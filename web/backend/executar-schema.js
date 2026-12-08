// Executa web/backend/schema.sql no banco configurado no .env.
// Uso: node web/backend/executar-schema.js
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

// Aceita uma URL completa do Railway (MYSQL_PUBLIC_URL / DATABASE_URL)
function conexaoPorUrl() {
  const url =
    process.env.MYSQL_URL ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.DATABASE_URL ||
    process.env.DB_URL;
  if (!url) return null;
  const partes = /^mysql:\/\/([^:]+):([^@]+)@([^:/]+)(?::(\d+))?\/([^?]+)/i.exec(url);
  if (!partes) {
    console.warn("[schema] URL de banco não reconhecida:", url.split("@")[0] + "@***");
    return null;
  }
  return {
    user: decodeURIComponent(partes[1]),
    password: decodeURIComponent(partes[2]),
    host: partes[3],
    port: partes[4] ? Number(partes[4]) : 3306,
    database: decodeURIComponent(partes[5]),
  };
}

async function main() {
  const url = conexaoPorUrl();
  const nomeBanco = (url && url.database) || process.env.DB_NAME || "LDS";
  let sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");

  // Respeita o DB_NAME configurado no ambiente
  sql = sql
    .replace(/CREATE DATABASE IF NOT EXISTS LDS[^;]*;/i,
      `CREATE DATABASE IF NOT EXISTS \`${nomeBanco}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`)
    .replace(/^USE LDS;/im, `USE \`${nomeBanco}\`;`);

  const conexao = await mysql.createConnection({
    host: url ? url.host : process.env.DB_HOST,
    port: url ? url.port : Number(process.env.DB_PORT) || 3306,
    user: url ? url.user : process.env.DB_USER,
    password: url ? url.password : process.env.DB_PASS,
    multipleStatements: true,
  });

  try {
    console.log(`Executando schema.sql no banco "${nomeBanco}"...`);
    await conexao.query(sql);

    const [tabelas] = await conexao.query(
      `SELECT TABLE_NAME FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`,
      [nomeBanco]
    );

    console.log("Tabelas criadas/verificadas:");
    for (const tabela of tabelas) {
      console.log(`  - ${tabela.TABLE_NAME}`);
    }
    console.log("Schema executado com sucesso!");
  } finally {
    await conexao.end();
  }
}

main().catch((erro) => {
  console.error("Falha ao executar o schema:", erro.message);
  process.exitCode = 1;
});
