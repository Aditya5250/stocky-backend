// src/reward.js
const pool = require('./db');

async function rewardUser({ userId, stockSymbol, quantity, idempotencyKey = null }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // idempotency check: if a key was provided, avoid duplicate processing
    if (idempotencyKey) {
      const check = await client.query(`SELECT id FROM rewards WHERE idempotency_key = $1`, [idempotencyKey]);
      if (check.rows.length > 0) {
        await client.query('ROLLBACK');
        return { success: false, message: 'Duplicate reward', rewardId: check.rows[0].id };
      }
    }

    // insert immutable reward record
    const insertReward = `
      INSERT INTO rewards (user_id, stock_symbol, quantity, idempotency_key)
      VALUES ($1, $2, $3, $4) RETURNING id
    `;
    const r = await client.query(insertReward, [userId, stockSymbol, quantity, idempotencyKey]);
    const rewardId = r.rows[0].id;

    // fetch latest price for valuation (may be null)
    const priceRes = await client.query(
      `SELECT price_in_inr FROM stock_prices WHERE stock_symbol = $1 ORDER BY fetched_at DESC LIMIT 1`,
      [stockSymbol]
    );
    const price = priceRes.rows.length ? parseFloat(priceRes.rows[0].price_in_inr) : null;
    const amount = price !== null ? price * Number(quantity) : null;

    // sample fees calculation (placeholder)
    const brokerage = amount !== null ? +(amount * 0.002).toFixed(4) : 0;
    const gst = +(brokerage * 0.18).toFixed(4);
    const totalFees = +(brokerage + gst).toFixed(4);

    // ledger transaction record
    const txRes = await client.query(
      `INSERT INTO ledger_transactions (reward_id, transaction_reference, description) VALUES ($1,$2,$3) RETURNING id`,
      [rewardId, `reward_${rewardId}_${Date.now()}`, `Reward ${quantity} ${stockSymbol} to user ${userId}`]
    );
    const transactionId = txRes.rows[0].id;

    // STOCK ledger entry: credit shares to user
    await client.query(
      `INSERT INTO ledger_entries (transaction_id, entry_type, account, stock_symbol, quantity)
       VALUES ($1,'STOCK',$2,$3,$4)`,
      [transactionId, `USER:${userId}`, stockSymbol, quantity]
    );

    // CASH ledger entry: company cash outflow (negative amount)
    if (amount !== null) {
      await client.query(
        `INSERT INTO ledger_entries (transaction_id, entry_type, account, amount_in_inr)
         VALUES ($1,'CASH','COMPANY:CASH',$2)`,
        [transactionId, -Math.abs(amount)]
      );
    }

    // FEE ledger entry: company fees (negative)
    if (totalFees > 0) {
      await client.query(
        `INSERT INTO ledger_entries (transaction_id, entry_type, account, amount_in_inr)
         VALUES ($1,'FEE','COMPANY:FEES',$2)`,
        [transactionId, -Math.abs(totalFees)]
      );
    }

    await client.query('COMMIT');
    return { success: true, rewardId, transactionId };

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { rewardUser };
