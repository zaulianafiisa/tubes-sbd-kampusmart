const mysql = require("mysql2/promise");
require("dotenv").config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "app_sbd",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "kampusmart_sbd",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 25),
  queueLimit: 0,
  namedPlaceholders: false,
});

module.exports = pool;