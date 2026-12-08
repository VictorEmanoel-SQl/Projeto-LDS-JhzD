// Aplica web/backend/migrate.sql usando as credenciais do .env.
// Uso: node web/backend/aplicar-migracao.js
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

async function main() {
  const nomeBanco = process.env.DB_NAME || "LDS";
  const sqlBruto = fs.readFileSync(path.join(__dirname, "migrate.sql"), "utf8");

  const sql = sqlBruto
    .replace(/USE LDS;/gi, `USE \`${nomeBanco}\`;`)
    .replace(/TABLE_SCHEMA = 'LDS'/gi, `TABLE_SCHEMA = '${nomeBanco}'`);

  const comandos = sql
    .split(";")
    .map((parte) =>
      parte
        .split(/\r?\n/)
        .filter((linha) => !linha.trim().startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter((parte) => parte.length > 0);

  const conexao = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
  });

  try {
    await conexao.query(`CREATE DATABASE IF NOT EXISTS \`${nomeBanco}\``);
    await conexao.query(`USE \`${nomeBanco}\``);

    let aplicados = 0;
    for (const comando of comandos) {
      if (/^USE\b/i.test(comando)) continue;
      await conexao.query(comando);
      aplicados += 1;
    }

    const [colunas] = await conexao.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'eventos'
         AND COLUMN_NAME IN ('criado_por_matricula', 'criado_por_nome')`,
      [nomeBanco]
    );
    const [tabelas] = await conexao.query(
      `SELECT TABLE_NAME FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'solicitacoes_evento'`,
      [nomeBanco]
    );

    console.log(`Migração aplicada: ${aplicados} comandos executados.`);
    console.log(`Colunas em eventos: ${colunas.map((c) => c.COLUMN_NAME).join(", ") || "nenhuma"}`);
    console.log(`Tabela solicitacoes_evento: ${tabelas.length ? "presente" : "AUSENTE"}`);
  } finally {
    await conexao.end();
  }
}

main().catch((erro) => {
  console.error("Falha ao aplicar a migração:", erro.message);
  process.exitCode = 1;
});
