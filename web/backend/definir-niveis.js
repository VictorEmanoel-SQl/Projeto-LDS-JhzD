// Ajuste pontual dos níveis das contas existentes de administrador.
// Uso: node web/backend/definir-niveis.js
require("dotenv").config();

const mysql = require("mysql2/promise");

const ADMINS = ["55555555", "66666666"];

async function main() {
  const conexao = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
  });

  try {
    await conexao.query("UPDATE administrador SET nivel = 'organizador'");
    if (ADMINS.length) {
      await conexao.query(
        `UPDATE administrador SET nivel = 'admin' WHERE matricula IN (${ADMINS.map(() => "?").join(",")})`,
        ADMINS
      );
    }
    const [linhas] = await conexao.query(
      "SELECT matricula, nome, nivel FROM administrador ORDER BY id"
    );
    console.log(JSON.stringify(linhas, null, 2));
  } finally {
    await conexao.end();
  }
}

main().catch((erro) => {
  console.error("Falha:", erro.message);
  process.exitCode = 1;
});
