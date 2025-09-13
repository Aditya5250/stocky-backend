// db/init.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/db');  // this imports the pool object above

async function runSchema() {
  const sqlPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  try {
    await pool.query('BEGIN');
    await pool.query(sql);
    await pool.query('COMMIT');
    console.log('Schema applied successfully ✅');
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Error applying schema:', err);
    process.exit(1);
  } finally {
    await pool.end();  // this will now exist, since pool is a Pool instance
  }
}

runSchema();

