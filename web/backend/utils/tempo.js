// web/backend/utils/tempo.js
// Utilitários de timeout para consultas ao banco e operações lentas.
// Item 3 do relatório (seção 4.4.e): "tratamento padronizado de erro e timeout".

const { erros } = require("./erros");

const TEMPO_ESGOTADO = Symbol("TEMPO_ESGOTADO");
const SEM_RESPOSTA = Symbol("SEM_RESPOSTA");

function agendar(ms, valor) {
  let timer = setTimeout(() => valor.onTimer(), ms);
  if (typeof timer.unref === "function") timer.unref();
  return timer;
}

/**
 * Executa `promessa` com limite de tempo.
 * Rejeita com ErroApp 504 (TEMPO_ESGOTADO) se passar de `ms`.
 */
async function comTimeout(promessa, ms = 8000, rotulo = "a consulta") {
  let timer;
  try {
    const prazo = new Promise((_, reject) => {
      timer = agendar(ms, { onTimer: () => reject(TEMPO_ESGOTADO) });
    });
    return await Promise.race([promessa, prazo]);
  } catch (erro) {
    if (erro === TEMPO_ESGOTADO) {
      throw erros.tempoEsgotado();
    }
    if (erro && erro.name === "ErroApp") throw erro;
    throw erros.interno(`Falha ao executar ${rotulo}.`, erro);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Igual a comTimeout, mas NUNCA lança: devolve { ok, valor } ou { ok: false, erro }.
 * Usado no login em paralelo, para que uma tabela lenta não congele a resposta
 * quando a outra já respondeu com sucesso.
 */
async function comTimeoutResultado(promessa, ms = 8000) {
  let timer;
  try {
    const prazo = new Promise((resolve) => {
      timer = agendar(ms, { onTimer: () => resolve(SEM_RESPOSTA) });
    });
    const resultado = await Promise.race([
      promessa.then(
        (valor) => ({ ok: true, valor }),
        (erro) => ({ ok: false, erro }),
      ),
      prazo,
    ]);
    return resultado === SEM_RESPOSTA
      ? { ok: false, erro: erros.tempoEsgotado() }
      : resultado;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { comTimeout, comTimeoutResultado };
