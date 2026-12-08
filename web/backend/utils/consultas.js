// web/backend/utils/consulta.js
// Helpers de consulta segura (sem interpolar valores em SQL).

function escaparLike(texto) {
  return String(texto).replace(/[\\%_]/g, (caractere) => `\\${caractere}`);
}

/**
 * Monta a cláusula de busca reutilizável.
 * @param {string} termo valor vindo da query string
 * @param {Array<string>} colunas colunas que participam do LIKE
 * @returns {{ sql: string, params: string[] }}
 */
function clausulaBusca(termo, colunas) {
  const texto = String(termo || "").trim();
  if (!texto) return { sql: "", params: [] };
  const like = `%${escaparLike(texto.slice(0, 100))}%`;
  const sql = ` AND (${colunas.map((c) => `${c} LIKE ?`).join(" OR ")})`;
  return { sql, params: colunas.map(() => like) };
}

/**
 * Converte um parâmetro de paginação em inteiro dentro de limites seguros.
 * Devolve sempre número — nunca NaN, nunca negativo.
 */
function inteiro(valor, { padrao, minimo = 1, maximo = Number.MAX_SAFE_INTEGER } = {}) {
  const numero = Number.parseInt(valor, 10);
  if (!Number.isFinite(numero)) return padrao;
  return Math.min(Math.max(numero, minimo), maximo);
}

const PAGINACAO = {
  limite(padrao = 10, maximo = 50) {
    return (valor) => inteiro(valor, { padrao, minimo: 1, maximo });
  },
  pagina(valor) {
    return inteiro(valor, { padrao: 1, minimo: 1, maximo: 100_000 });
  },
};

/** Formata uma lista de campos para o SELECT (whitelist já aplicada no chamador). */
function colunas(lista) {
  return lista.join(",\n               ");
}

module.exports = { escaparLike, clausulaBusca, inteiro, PAGINACAO, colunas };
