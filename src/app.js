// src/app.js
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const pool = require('./db');
const { rewardUser } = require('./reward');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// health
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// POST /reward
app.post('/reward', async (req, res) => {
  const { userId, stockSymbol, quantity, idempotencyKey } = req.body;
  if (!userId || !stockSymbol || !quantity) return res.status(400).json({ error: 'userId, stockSymbol, quantity required' });
  try {
    const result = await rewardUser({ userId, stockSymbol, quantity, idempotencyKey });
    res.status(201).json({ message: 'Reward processed', data: result });
  } catch (err) {
    console.error('POST /reward error:', err);
    res.status(500).json({ error: 'Failed to process reward', details: err.message });
  }
});

// GET /today-stocks/:userId
app.get('/today-stocks/:userId', async (req, res) => {
  const userId = req.params.userId;
  try {
    const { rows } = await pool.query(
      `SELECT id, stock_symbol, quantity, rewarded_at
       FROM rewards
       WHERE user_id = $1 AND rewarded_at::date = CURRENT_DATE
       ORDER BY rewarded_at`,
      [userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch today stocks' });
  }
});

// GET /stats/:userId
app.get('/stats/:userId', async (req, res) => {
  const userId = req.params.userId;
  try {
    const todaySql = `
      SELECT stock_symbol, SUM(quantity) AS total_shares
      FROM rewards
      WHERE user_id = $1 AND rewarded_at::date = CURRENT_DATE
      GROUP BY stock_symbol
    `;
    const todayRes = await pool.query(todaySql, [userId]);

    const portfolioSql = `
      WITH holdings AS (
        SELECT stock_symbol, SUM(quantity) AS total_shares
        FROM rewards
        WHERE user_id = $1
        GROUP BY stock_symbol
      )
      SELECT h.stock_symbol, h.total_shares,
        sp.price_in_inr,
        (h.total_shares * sp.price_in_inr)::numeric(18,4) AS value_in_inr
      FROM holdings h
      JOIN LATERAL (
        SELECT price_in_inr
        FROM stock_prices sp2
        WHERE sp2.stock_symbol = h.stock_symbol
        ORDER BY sp2.fetched_at DESC
        LIMIT 1
      ) sp ON TRUE;
    `;
    const portfolioRes = await pool.query(portfolioSql, [userId]);

    // sum portfolio
    let portfolioValue = 0;
    portfolioRes.rows.forEach(r => { portfolioValue += parseFloat(r.value_in_inr || 0); });

    res.json({ today: todayRes.rows, portfolio_value: portfolioValue.toFixed(4) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// GET /historical-inr/:userId
app.get('/historical-inr/:userId', async (req, res) => {
  const userId = req.params.userId;
  try {
    const sql = `
      WITH days AS (
        SELECT generate_series(
          (SELECT COALESCE(MIN(rewarded_at::date), CURRENT_DATE - INTERVAL '7 day') FROM rewards WHERE user_id = $1),
          (CURRENT_DATE - INTERVAL '1 day')::date,
          INTERVAL '1 day'
        )::date AS day
      ),
      daily_rewards AS (
        SELECT rewarded_at::date AS day, stock_symbol, SUM(quantity) AS total_qty
        FROM rewards
        WHERE user_id = $1
        GROUP BY rewarded_at::date, stock_symbol
      )
      SELECT d.day,
        COALESCE(SUM(dr.total_qty * p.price_in_inr), 0)::numeric(18,4) AS inr_value
      FROM days d
      LEFT JOIN daily_rewards dr ON dr.day = d.day
      LEFT JOIN LATERAL (
        SELECT sp.price_in_inr
        FROM stock_prices sp
        WHERE sp.stock_symbol = dr.stock_symbol
          AND sp.fetched_at::date <= d.day
        ORDER BY sp.fetched_at DESC
        LIMIT 1
      ) p ON dr.stock_symbol IS NOT NULL
      GROUP BY d.day
      ORDER BY d.day;
    `;
    const { rows } = await pool.query(sql, [userId]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch historical INR' });
  }
});

// GET /portfolio/:userId
app.get('/portfolio/:userId', async (req, res) => {
  const userId = req.params.userId;
  try {
    const sql = `
      SELECT
        r.stock_symbol,
        SUM(r.quantity) AS total_shares,
        sp.price_in_inr AS latest_price,
        (SUM(r.quantity) * sp.price_in_inr)::numeric(18,4) AS value_in_inr
      FROM rewards r
      JOIN LATERAL (
        SELECT price_in_inr
        FROM stock_prices sp2
        WHERE sp2.stock_symbol = r.stock_symbol
        ORDER BY sp2.fetched_at DESC
        LIMIT 1
      ) sp ON TRUE
      WHERE r.user_id = $1
      GROUP BY r.stock_symbol, sp.price_in_inr
      ORDER BY value_in_inr DESC;
    `;
    const { rows } = await pool.query(sql, [userId]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

module.exports = app;
