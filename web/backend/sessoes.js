// sessoes.js - store de sessões do express-session em MySQL.
// Substitui o MemoryStore: sessões sobrevivem a reinícios e funcionam
// com múltiplas instâncias (desde que apontem para o mesmo banco).

require("dotenv").config();

const session = require("express-session");
const db = require("./node_connectionBD");

const SQL_CRIAR = `
  CREATE TABLE IF NOT EXISTS sessoes (
    sid VARCHAR(255) NOT NULL PRIMARY KEY,
    sessao JSON NOT NULL,
    expirado_em INT NOT NULL,
    INDEX idx_sessoes_expirado (expirado_em)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`;

function expiracao(sessao) {
  const cookie = sessao && sessao.cookie;
  let ms;
  if (cookie && cookie.expires) {
    ms = new Date(cookie.expires).getTime();
  } else if (cookie && cookie.maxAge) {
    ms = Date.now() + Number(cookie.maxAge);
  } else {
    ms = Date.now() + 1000 * 60 * 60 * 8;
  }
  return Math.floor(ms / 1000);
}

class MySQLSessionStore extends session.Store {
  constructor() {
    super();
    this._pronto = db
      .queryAsync(SQL_CRIAR)
      .catch((erro) => console.error("[sessoes] erro ao criar tabela:", erro.message));

    // Remove sessões expiradas a cada 15 minutos.
    this._limpeza = setInterval(() => this.limparExpiradas(), 15 * 60 * 1000);
    if (this._limpeza.unref) this._limpeza.unref();
  }

  async limparExpiradas() {
    try {
      await this._pronto;
      await db.queryAsync("DELETE FROM sessoes WHERE expirado_em < ?", [
        Math.floor(Date.now() / 1000),
      ]);
    } catch (erro) {
      console.warn("[sessoes] falha ao limpar expiradas:", erro.message);
    }
  }

  async get(sid, cb) {
    try {
      await this._pronto;
      const linhas = await db.queryAsync(
        "SELECT sessao, expirado_em FROM sessoes WHERE sid = ? LIMIT 1",
        [sid]
      );
      if (!linhas.length) return cb(null, null);

      const expirado = Number(linhas[0].expirado_em) < Math.floor(Date.now() / 1000);
      if (expirado) {
        await db.queryAsync("DELETE FROM sessoes WHERE sid = ?", [sid]);
        return cb(null, null);
      }

      const dados = linhas[0].sessao;
      const sessao = typeof dados === "string" ? JSON.parse(dados) : dados;
      return cb(null, sessao);
    } catch (erro) {
      return cb(erro);
    }
  }

  async set(sid, sessao, cb) {
    try {
      await this._pronto;
      await db.queryAsync(
        `INSERT INTO sessoes (sid, sessao, expirado_em)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE sessao = VALUES(sessao), expirado_em = VALUES(expirado_em)`,
        [sid, JSON.stringify(sessao), expiracao(sessao)]
      );
      return cb && cb(null);
    } catch (erro) {
      console.error("[sessoes] erro ao salvar:", erro.message);
      return cb && cb(erro);
    }
  }

  async destroy(sid, cb) {
    try {
      await this._pronto;
      await db.queryAsync("DELETE FROM sessoes WHERE sid = ?", [sid]);
      return cb && cb(null);
    } catch (erro) {
      return cb && cb(erro);
    }
  }

  async touch(sid, sessao, cb) {
    try {
      await this._pronto;
      await db.queryAsync(
        "UPDATE sessoes SET expirado_em = ? WHERE sid = ?",
        [expiracao(sessao), sid]
      );
      return cb && cb(null);
    } catch (erro) {
      return cb && cb(erro);
    }
  }
}

module.exports = MySQLSessionStore;
