const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kampusmart_sbd',
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 25),
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: process.env.DB_NAME });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/api/overview', async (req, res) => {
  try {
    const [tables] = await pool.query(
      `SELECT TABLE_NAME, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ?`,
      [process.env.DB_NAME || 'kampusmart_sbd']
    );
    res.json({ tables });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 10)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const [rows] = await pool.query(
      'SELECT id, ref_code, customer_id, amount, status, created_at FROM transaction_logs ORDER BY id DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );
    res.json({ rows, limit, offset });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`Backend berjalan di http://localhost:${port}`);
});
