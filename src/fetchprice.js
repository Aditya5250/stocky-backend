// src/fetchPrices.js
const pool = require('./db');

const stocks = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK'];

async function insertPrices() {
  try {
    for (const s of stocks) {
      const price = (Math.random() * 5000 + 500).toFixed(2);
      await pool.query(
        `INSERT INTO stock_prices (stock_symbol, price_in_inr) VALUES ($1,$2)`,
        [s, price]
      );
      console.log(`Inserted ${s} price: ₹${price}`);
    }
  } catch (err) {
    console.error('Error inserting prices:', err);
  } finally {
    await pool.end();
  }
}

insertPrices();
