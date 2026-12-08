// web/backend/utils/cache.js
// Item 2 do relatório (seção 4.4.d): cache em memória com Map + TTL para GET /eventos.
//
// - TTL padrão de 60s (configurável em CACHE_TTL_MS).
// - Limite de entradas para não crescer sem controle (Map mantém ordem de inserção,
//   então descartamos a mais antiga).
// - Invalidado automaticamente quando um evento é criado (POST /eventos), para o
//   organizador ver o próprio evento na hora.

const TTL_PADRAO = Number(process.env.CACHE_TTL_MS) || 60_000;
const MAX_ENTRADAS = Number(process.env.CACHE_MAX) || 200;

class CacheTTL {
  constructor({ ttl = TTL_PADRAO, max = MAX_ENTRADAS } = {}) {
    this.ttl = ttl;
    this.max = max;
    this.mapa = new Map(); // chave -> { valor, expiraEm }
    this.hits = 0;
    this.misses = 0;

    const limpeza = setInterval(() => this.limparExpirados(), Math.max(this.ttl, 30_000));
    if (typeof limpeza.unref === "function") limpeza.unref();
  }

  /** Devolve o valor se ainda estiver válido, senão undefined. */
  get(chave) {
    const item = this.mapa.get(chave);
    if (!item) {
      this.misses++;
      return undefined;
    }
    if (item.expiraEm <= Date.now()) {
      this.mapa.delete(chave);
      this.misses++;
      return undefined;
    }
    this.hits++;
    return item.valor;
  }

  set(chave, valor, ttl = this.ttl) {
    if (this.mapa.size >= this.max) {
      // remove a entrada mais antiga (primeira chave do Map)
      const maisAntiga = this.mapa.keys().next().value;
      if (maisAntiga !== undefined) this.mapa.delete(maisAntiga);
    }
    this.mapa.set(chave, { valor, expiraEm: Date.now() + ttl });
    return valor;
  }

  /** Cache-aside: devolve do cache ou executa `fn` e guarda o resultado. */
  async lembrar(chave, fn, ttl = this.ttl) {
    const emCache = this.get(chave);
    if (emCache !== undefined) return emCache;
    const valor = await fn();
    this.set(chave, valor, ttl);
    return valor;
  }

  invalidar(chave) {
    if (chave === undefined) {
      const tamanho = this.mapa.size;
      this.mapa.clear();
      return tamanho;
    }
    return this.mapa.delete(chave) ? 1 : 0;
  }

  invalidarPrefixo(prefixo) {
    let removidas = 0;
    for (const chave of this.mapa.keys()) {
      if (String(chave).startsWith(prefixo)) {
        this.mapa.delete(chave);
        removidas++;
      }
    }
    return removidas;
  }

  limparExpirados() {
    const agora = Date.now();
    for (const [chave, item] of this.mapa) {
      if (item.expiraEm <= agora) this.mapa.delete(chave);
    }
  }

  estatisticas() {
    const total = this.hits + this.misses;
    return {
      entradas: this.mapa.size,
      ttlMs: this.ttl,
      hits: this.hits,
      misses: this.misses,
      taxaAcerto: total ? Number(((this.hits / total) * 100).toFixed(1)) : 0,
    };
  }
}

const cacheEventos = new CacheTTL();

module.exports = { CacheTTL, cacheEventos };
