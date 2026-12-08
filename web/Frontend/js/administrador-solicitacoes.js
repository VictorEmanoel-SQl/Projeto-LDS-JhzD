// administrador-solicitacoes.js
// Versão final das telas de solicitação (layout das imagens enviadas).
// Carregado depois de administrador.js: substitui renderizarSolicitacoes()
// e carregarSolicitacoes() com o visual aprovado.

function formatarDataSolicitacao(valor) {
  if (!valor) return "";
  const data = new Date(String(valor).slice(0, 10) + "T00:00:00");
  return Number.isNaN(data.getTime()) ? String(valor).slice(0, 10) : data.toLocaleDateString("pt-BR");
}

function formatarHoraSolicitacao(valor) {
  return valor ? String(valor).slice(0, 5) : "";
}

function duracaoSolicitacao(sol) {
  const inicio = formatarHoraSolicitacao(sol.hora_inicio);
  const fim = formatarHoraSolicitacao(sol.hora_fim);
  return inicio && fim ? `${inicio} - ${fim}` : "";
}

function renderizarSolicitacoes(solicitacoes) {
  const lista = obterLista();
  const vazio = obterEstadoVazio();
  if (!lista) return;

  esconderSkeletons();
  lista.innerHTML = "";

  if (!solicitacoes.length) {
    if (vazio) {
      vazio.style.display = "block";
      const p = vazio.querySelector("p");
      if (p) p.textContent = "NÃO HÁ SOLICITAÇÕES PENDENTES";
    }
    return;
  }

  if (vazio) vazio.style.display = "none";

  solicitacoes.forEach((sol) => {
    const card = document.createElement("article");
    card.className = "evento-card solicitacao-card";

    const info = document.createElement("div");

    const organizador = document.createElement("h2");
    organizador.textContent = `Organizado por ${sol.solicitante_nome || sol.organizador || "—"}`;
    info.appendChild(organizador);

    const titulo = document.createElement("h3");
    titulo.textContent = sol.titulo || "Solicitação de evento";
    info.appendChild(titulo);

    const linha1 = document.createElement("p");
    const local = sol.local_eventos || "";
    linha1.textContent = `${formatarDataSolicitacao(sol.data_evento)} · ${duracaoSolicitacao(sol)}${local ? " " + local : ""}`;
    info.appendChild(linha1);

    const linha2 = document.createElement("p");
    const palestrante = sol.palestrante ? `Palestrante: ${sol.palestrante} · ` : "";
    linha2.textContent = `${palestrante}${duracaoSolicitacao(sol) ? duracaoSolicitacao(sol) + " · " : ""}${sol.numero_vagas || 0} vagas`;
    info.appendChild(linha2);

    card.appendChild(info);

    const botoes = document.createElement("div");
    botoes.className = "solicitacao-botoes";

    const aprovar = document.createElement("button");
    aprovar.type = "button";
    aprovar.className = "btn-aprovar";
    aprovar.textContent = "Aprovar";
    aprovar.addEventListener("click", async () => {
      if (!(await confirmarAprovacao(sol))) return;
      try {
        const resposta = await fetch(`/solicitacoes-evento/${encodeURIComponent(sol.id)}/aprovar`, {
          method: "POST",
          credentials: "include",
        });
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.success) {
          throw new Error(resultado.message || "Falha ao aprovar.");
        }
        await Popup.success("Evento criado com sucesso!", { titulo: "Solicitação aprovada" });
        carregarSolicitacoes();
      } catch (erro) {
        await Popup.error(erro.message, { titulo: "Erro" });
      }
    });

    const reprovar = document.createElement("button");
    reprovar.type = "button";
    reprovar.className = "btn-reprovar";
    reprovar.textContent = "Reprovar";
    reprovar.addEventListener("click", async () => {
      const justificativa = await confirmarReprovacao(sol);
      if (justificativa === null) return;
      try {
        const resposta = await fetch(`/solicitacoes-evento/${encodeURIComponent(sol.id)}/rejeitar`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ justificativa }),
        });
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.success) {
          throw new Error(resultado.message || "Falha ao rejeitar.");
        }
        await Popup.success("Solicitação reprovada.", { titulo: "Solicitação reprovada" });
        carregarSolicitacoes();
      } catch (erro) {
        await Popup.error(erro.message, { titulo: "Erro" });
      }
    });

    botoes.append(aprovar, reprovar);
    card.appendChild(botoes);
    lista.appendChild(card);
  });
}

function criarOverlayModal() {
  document.querySelectorAll(".modal-acao").forEach((el) => el.remove());
  const overlay = document.createElement("div");
  overlay.className = "modal-acao";
  document.body.appendChild(overlay);
  return overlay;
}

function confirmarAprovacao(sol) {
  const overlay = criarOverlayModal();
  const caixa = document.createElement("div");
  caixa.className = "modal-acao-caixa";
  caixa.innerHTML = `
    <h2></h2>
    <div class="modal-acao-botoes">
      <button type="button" data-acao="confirmar">Confirmar</button>
      <button type="button" data-acao="voltar">Voltar</button>
    </div>`;
  caixa.querySelector("h2").textContent = `“${sol.titulo || "evento"}” será realmente aprovado?`;
  overlay.appendChild(caixa);
  overlay.classList.add("aberto");

  return new Promise((resolve) => {
    function finalizar(valor) {
      overlay.remove();
      resolve(valor);
    }
    caixa.querySelector('[data-acao="confirmar"]').addEventListener("click", () => finalizar(true));
    caixa.querySelector('[data-acao="voltar"]').addEventListener("click", () => finalizar(false));
    overlay.addEventListener("click", (evento) => {
      if (evento.target === overlay) finalizar(false);
    });
  });
}

function confirmarReprovacao(sol) {
  const overlay = criarOverlayModal();
  const caixa = document.createElement("div");
  caixa.className = "modal-acao-caixa claro";
  caixa.innerHTML = `
    <h2></h2>
    <div class="modal-acao-botoes">
      <button type="button" data-acao="confirmar">Reprovar</button>
      <button type="button" data-acao="voltar">Voltar</button>
    </div>
    <label for="justificativa-app">Justificativa:</label>
    <textarea id="justificativa-app" placeholder="Adicione uma justificativa plausível para o evento ser reprovado."></textarea>`;
  caixa.querySelector("h2").textContent = `“${sol.titulo || "evento"}” será realmente reprovado?`;
  overlay.appendChild(caixa);
  overlay.classList.add("aberto");

  return new Promise((resolve) => {
    function finalizar(valor) {
      overlay.remove();
      resolve(valor);
    }
    caixa.querySelector('[data-acao="confirmar"]').addEventListener("click", () => {
      finalizar(caixa.querySelector("textarea").value.trim());
    });
    caixa.querySelector('[data-acao="voltar"]').addEventListener("click", () => finalizar(null));
    overlay.addEventListener("click", (evento) => {
      if (evento.target === overlay) finalizar(null);
    });
  });
}

async function carregarSolicitacoes() {
  const controller = criarController();
  mostrarSkeletons();
  try {
    const resposta = await fetch("/solicitacoes-evento?status=pendente", {
      credentials: "include",
      signal: controller.signal,
    });
    const resultado = await resposta.json();
    if (!resposta.ok || !resultado.success) {
      throw new Error(resultado.message || "Falha ao buscar solicitações.");
    }
    renderizarSolicitacoes(resultado.solicitacoes || []);
  } catch (erro) {
    if (erro.name !== "AbortError" || controller.tempoEsgotado) {
      mostrarErroCarregamento("ERRO AO CARREGAR SOLICITAÇÕES");
    }
  } finally {
    finalizarController(controller);
  }
}
