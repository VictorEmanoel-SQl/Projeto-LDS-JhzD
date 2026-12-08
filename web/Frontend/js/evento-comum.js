// evento-comum.js - utilitários compartilhados pelas telas de evento
// Carregar depois de popup.js e antes do JS específico da página.

const EventoComum = (() => {
  const TEMPO_LIMITE = 30000;

  // Limpeza única de estados salvos pelos protótipos (inscrições/presenças
  // de demonstração). Depois disso, só dados realmente adicionados aparecem.
  if (localStorage.getItem("dadosTesteLimpos") !== "1") {
    Object.keys(localStorage).forEach((chave) => {
      if (chave === "inscricoesAtividades" || chave.startsWith("presencaEvento_")) {
        localStorage.removeItem(chave);
      }
    });
    localStorage.setItem("dadosTesteLimpos", "1");
  }

  function obterEventoId() {
    const params = new URLSearchParams(window.location.search);
    return params.get("evento_id") || params.get("id") || "";
  }

  function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (caractere) => {
      const mapa = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return mapa[caractere];
    });
  }

  function formatarData(valor) {
    if (!valor) return "";
    const data = new Date(`${String(valor).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(data.getTime())) return String(valor);
    return data.toLocaleDateString("pt-BR");
  }

  function formatarHora(valor) {
    return valor ? String(valor).slice(0, 5) : "";
  }

  function imagemEvento(evento) {
    const caminho = evento && evento.imagem_evento;
    if (!caminho) return "assets/fundo-800.webp";
    return caminho.startsWith("/") ? caminho : `/uploads/${caminho}`;
  }

  async function buscarJson(url) {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE);
    try {
      const resposta = await fetch(url, {
        credentials: "include",
        signal: controlador.signal,
        cache: "no-store",
      });
      if (!resposta.ok) return null;
      return await resposta.json();
    } catch (erro) {
      console.warn("EventoComum: falha ao consultar", url, erro);
      return null;
    } finally {
      clearTimeout(temporizador);
    }
  }

  async function carregarEvento(id) {
    const resultado = await buscarJson("/eventos?limit=50");
    const eventos = (resultado && resultado.eventos) || [];

    if (id) {
      // Se não existir no banco, devolve só o id: nenhum dado inventado.
      return eventos.find((ev) => String(ev.id) === String(id)) || { id };
    }
    return eventos[0] || {};
  }

  async function carregarAtividades(id) {
    if (!id) return [];
    const resultado = await buscarJson(`/eventos/${encodeURIComponent(id)}/atividades`);
    return (resultado && resultado.atividades) || [];
  }

  function voltar(padrao) {
    // Nunca usar history.back(): isso cria loop entre evento e validação.
    const origem = localStorage.getItem("paginaOrigem");
    localStorage.removeItem("paginaOrigem");
    window.location.href = origem || padrao;
  }

  /** Parágrafo de descrição com no máximo 3 linhas e botão "Ler mais". */
  function montarDescricao(texto, classeExtra = "descricao-evento") {
    const wrapper = document.createElement("div");
    const paragrafo = document.createElement("p");
    paragrafo.className = `${classeExtra} descricao-limitada`;
    paragrafo.textContent = texto || "";
    wrapper.appendChild(paragrafo);

    if (String(texto || "").trim().length > 140) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "ler-mais";
      botao.textContent = "Ler mais";
      botao.addEventListener("click", () => {
        const aberto = paragrafo.classList.toggle("descricao-aberta");
        botao.textContent = aberto ? "Ler menos" : "Ler mais";
      });
      wrapper.appendChild(botao);
    }

    return wrapper;
  }

  return {
    obterEventoId,
    montarDescricao,
    escapar,
    formatarData,
    formatarHora,
    imagemEvento,
    carregarEvento,
    carregarAtividades,
    voltar,
  };
})();

window.EventoComum = EventoComum;
