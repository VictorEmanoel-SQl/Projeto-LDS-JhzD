require("dotenv").config();
const mysql = require("mysql2");

// No Railway, o MySQL injeta MYSQL_PUBLIC_URL / DATABASE_URL.
// Aceitamos essa URL ou as variáveis DB_* separadas.
function configUrl() {
  const url =
    process.env.MYSQL_URL ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.DATABASE_URL ||
    process.env.DB_URL;
  if (!url) return null;
  const partes = /^mysql:\/\/([^:]+):([^@]+)@([^:/]+)(?::(\d+))?\/([^?]+)/i.exec(url);
  if (!partes) return null;
  return {
    host: partes[3],
    port: partes[4] ? Number(partes[4]) : 3306,
    user: decodeURIComponent(partes[1]),
    password: decodeURIComponent(partes[2]),
    database: decodeURIComponent(partes[5]),
  };
}

const url = configUrl();

// Pool de conexões: várias requisições concorrentes reaproveitam conexões TCP.
const pool = mysql.createPool({
  host: url ? url.host : process.env.DB_HOST,
  port: url ? url.port : Number(process.env.DB_PORT) || 3306,
  user: url ? url.user : process.env.DB_USER,
  password: url ? url.password : process.env.DB_PASS,
  database: url ? url.database : process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Versão promisificada de pool.query, usada pelos serviços (login, cadastro).
 * O pool continua expondo o callback original para o restante do controller.
 */
function queryAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    pool.query(sql, params, (err, results) => {
      if (err) return reject(err);
      resolve(results);
    });
  });
}

pool.getConnection((err, connection) => {
  if (err) {
    console.error("Erro ao conectar ao banco:", err.message);
    return;
  }
  console.log("Conectado ao MySQL");
  connection.release();
});

module.exports = pool;
module.exports.queryAsync = queryAsync;
