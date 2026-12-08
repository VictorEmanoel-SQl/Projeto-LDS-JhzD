// ============================================================================
// index.js — tela do administrador
// Busca com paginação, skeleton, debounce, AbortController e timeout.
// ============================================================================

let controllerEventos = null;
let debounceTimer = null;
let termoAtual = "";
let paginaAtual = 1;
let modoMeus = false;

function obterLista() {
  return document.getElementById("lista-eventos");
}

function obterEstadoVazio() {
  return document.querySelector(".estado-vazio");
}

// ---------- Skeleton ----------
function mostrarSkeletons(qtd = 3) {
  const lista = obterLista();
  if (!lista) return;
  const vazio = obterEstadoVazio();
  if (vazio) vazio.style.display = "none";

  lista.innerHTML = "";
  for (let i = 0; i < qtd; i++) {
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton-card";
    skeleton.setAttribute("aria-hidden", "true");
    skeleton.innerHTML = `
      <div class="skeleton-img"></div>
      <div class="skeleton-info">
        <div class="skeleton-line skeleton-title"></div>
        <div class="skeleton-line skeleton-sub"></div>
        <div class="skeleton-line skeleton-sub"></div>
      </div>`;
    lista.appendChild(skeleton);
  }
}

function esconderSkeletons() {
  const lista = obterLista();
  if (!lista) return;
  lista.querySelectorAll(".skeleton-card").forEach((el) => el.remove());
}

// ---------- Renderização ----------
function criarCardEvento(ev) {
  const card = document.createElement("article");
  card.className = "evento-card";

  const img = document.createElement("img");
  img.src = ev.imagem_evento || "assets/fundo-800.webp";
  img.alt = ev.titulo || "Imagem do evento";
  img.loading = "lazy";
  img.decoding = "async";
  img.width = 300;
  img.height = 200;
  card.appendChild(img);

  const info = document.createElement("div");
  info.className = "evento-info";

  const titulo = document.createElement("h2");
  titulo.textContent = ev.titulo || "";
  info.appendChild(titulo);

  const data = ev.data_evento
    ? new Date(`${ev.data_evento}T00:00:00`).toLocaleDateString("pt-BR")
    : "";

  const campos = [
    ["Palestrante", ev.palestrante],
    ["Organizador", ev.organizador],
    ["Data", `${data} - ${ev.hora_inicio || ""} às ${ev.hora_fim || ""}`],
    ["Local", ev.local_eventos],
    ["Vagas", ev.numero_vagas],
  ];

  campos.forEach(([rotulo, valor]) => {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = `${rotulo}: `;
    p.appendChild(strong);
    p.appendChild(document.createTextNode(valor ?? ""));
    info.appendChild(p);
  });

  card.appendChild(info);

  card.setAttribute("role", "link");
  card.tabIndex = 0;
  card.style.cursor = "pointer";
  const abrirEvento = () => {
    window.location.href = "detalhes-evento-admin.html?evento_id=" + encodeURIComponent(ev.id || "");
  };
  card.addEventListener("click", abrirEvento);
  card.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") abrirEvento();
  });

  return card;
}
function renderizarEventos(eventos) {
  const lista = obterLista();
  const vazio = obterEstadoVazio();
  if (!lista) return;

  esconderSkeletons();
  lista.innerHTML = "";

  if (!eventos.length) {
    if (vazio) {
      vazio.style.display = "block";
      const p = vazio.querySelector("p");
      if (p) p.textContent = "NENHUM EVENTO ENCONTRADO";
    }
    return;
  }

  if (vazio) vazio.style.display = "none";
  eventos.forEach((ev) => lista.appendChild(criarCardEvento(ev)));
}

function renderizarPaginacao(pag) {
  let paginacao = document.getElementById("paginacao-eventos");

  if (!pag || pag.totalPages <= 1) {
    if (paginacao) paginacao.remove();
    return;
  }

  if (!paginacao) {
    paginacao = document.createElement("div");
    paginacao.id = "paginacao-eventos";
    paginacao.className = "paginacao";
    const lista = obterLista();
    if (lista && lista.parentNode) {
      lista.parentNode.insertBefore(paginacao, lista.nextSibling);
    }
  }

  paginacao.innerHTML = `
    ${
      pag.hasPrev
        ? `<button type="button" data-pagina="${pag.page - 1}">← Anterior</button>`
        : ""
    }
    <span>Página ${pag.page} de ${pag.totalPages}</span>
    ${
      pag.hasNext
        ? `<button type="button" data-pagina="${pag.page + 1}">Próxima →</button>`
        : ""
    }`;

  paginacao.querySelectorAll("button[data-pagina]").forEach((btn) => {
    btn.addEventListener("click", () => {
      carregarEventos(Number(btn.dataset.pagina), modoMeus);
    });
  });
}

function mostrarErroCarregamento(mensagem) {
  const vazio = obterEstadoVazio();
  esconderSkeletons();
  if (!vazio) return;

  vazio.style.display = "block";
  const p = vazio.querySelector("p");
  if (p) p.textContent = mensagem;

  let btn = vazio.querySelector(".btn-recarregar");
  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-recarregar";
    btn.textContent = "Recarregar";
    vazio.appendChild(btn);
  }
  btn.onclick = () => carregarEventos(1, modoMeus);
}

// ---------- Controle de requisições ----------
function criarController() {
  if (controllerEventos) controllerEventos.abort();
  const controller = new AbortController();
  controller.temporizador = setTimeout(() => {
    controller.tempoEsgotado = true;
    controller.abort();
  }, 30000);
  controllerEventos = controller;
  return controller;
}

function finalizarController(controller) {
  clearTimeout(controller.temporizador);
  if (controllerEventos === controller) controllerEventos = null;
}

async function buscarEventos({ page = 1, busca = "", meus = false } = {}) {
  const controller = criarController();
  mostrarSkeletons();

  try {
    const params = new URLSearchParams({ page: String(page), limit: "12" });
    if (busca) params.set("busca", busca);
    if (meus) params.set("meus", "1");

    const resposta = await fetch(`/eventos?${params.toString()}`, {
      credentials: "include", // envia o cookie de sessão
      signal: controller.signal,
    });

    const resultado = await resposta.json();
    if (!resposta.ok || !resultado.success) {
      throw new Error(resultado.message || "Falha ao buscar eventos.");
    }

    paginaAtual = resultado.pagination?.page || page;
    renderizarEventos(resultado.eventos || []);
    renderizarPaginacao(resultado.pagination);
  } catch (erro) {
    if (erro.name === "AbortError") {
      // Cancelamento intencional (nova busca/saída da página) não é erro.
      if (controller.tempoEsgotado) {
        mostrarErroCarregamento("A busca demorou demais. Tente novamente.");
      }
      return;
    }
    console.error("Erro ao carregar eventos:", erro);
    mostrarErroCarregamento("ERRO AO CARREGAR OS EVENTOS");
  } finally {
    finalizarController(controller);
  }
}

async function carregarEventos(page = 1, meus = modoMeus) {
  return buscarEventos({ page, busca: termoAtual, meus });
}

function executarPesquisa(termo) {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    termoAtual = (termo || "").trim();
    carregarEventos(1, modoMeus);
  }, 300);
}

// ---------- Perfil ----------
async function carregarPerfil() {
  try {
    const resposta = await fetch("/perfil", { credentials: "include" });
    const dados = await resposta.json();
    if (!dados.success || !dados.usuario) return;

    const foto = dados.usuario.fotoPerfil || dados.usuario.foto_perfil;
    if (foto) {
      document
        .querySelectorAll("#fotoPerfilCabecalho, img.perfil, #previewFoto")
        .forEach((img) => {
          img.src = foto;
          img.style.display = "block";
        });
      document
        .querySelectorAll("#iconeUsuarioPadrao, #iconeUsuarioPadraoCabecalho")
        .forEach((el) => {
          el.style.display = "none";
        });
    }
  } catch (e) {
    console.error("Erro ao carregar perfil:", e);
  }
}

// ---------- Solicitações de criação de evento ----------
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
    info.className = "evento-info";

    const titulo = document.createElement("h2");
    titulo.textContent = sol.titulo || "Solicitação de evento";
    info.appendChild(titulo);

    [
      ["Solicitante", sol.solicitante_nome || "—"],
      ["Data", sol.data_evento || ""],
      ["Local", sol.local_eventos || ""],
      ["Descrição", sol.descricao || ""],
    ].forEach(([rotulo, valor]) => {
      const p = document.createElement("p");
      const strong = document.createElement("strong");
      strong.textContent = `${rotulo}: `;
      p.append(strong, document.createTextNode(valor ?? ""));
      info.appendChild(p);
    });

    const justificativa = document.createElement("input");
    justificativa.type = "text";
    justificativa.className = "justificativa";
    justificativa.placeholder = "Justificativa (opcional, usada na rejeição)";
    info.appendChild(justificativa);

    const botoes = document.createElement("div");
    botoes.className = "solicitacao-botoes";

    const aprovar = document.createElement("button");
    aprovar.type = "button";
    aprovar.className = "btn-bounce";
    aprovar.textContent = "Aprovar e criar evento";
    aprovar.addEventListener("click", async () => {
      if (!(await Popup.confirm(`Aprovar a criação do evento "${sol.titulo}"?`, { titulo: "Aprovar solicitação" }))) return;
      try {
        const resposta = await fetch(`/solicitacoes-evento/${encodeURIComponent(sol.id)}/aprovar`, {
          method: "POST",
          credentials: "include",
        });
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.success) throw new Error(resultado.message || "Falha ao aprovar.");
        await Popup.success("Evento criado com sucesso!", { titulo: "Solicitação aprovada" });
        carregarSolicitacoes();
      } catch (erro) {
        await Popup.error(erro.message, { titulo: "Erro" });
      }
    });

    const rejeitar = document.createElement("button");
    rejeitar.type = "button";
    rejeitar.className = "btn-bounce secundario";
    rejeitar.textContent = "Rejeitar";
    rejeitar.addEventListener("click", async () => {
      if (!(await Popup.confirm(`Rejeitar a solicitação do evento "${sol.titulo}"?`, { titulo: "Rejeitar solicitação" }))) return;
      try {
        const resposta = await fetch(`/solicitacoes-evento/${encodeURIComponent(sol.id)}/rejeitar`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ justificativa: justificativa.value.trim() }),
        });
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.success) throw new Error(resultado.message || "Falha ao rejeitar.");
        await Popup.success("Solicitação rejeitada.", { titulo: "Solicitação rejeitada" });
        carregarSolicitacoes();
      } catch (erro) {
        await Popup.error(erro.message, { titulo: "Erro" });
      }
    });

    botoes.append(aprovar, rejeitar);
    info.appendChild(botoes);
    card.setAttribute("role", "link");
  card.tabIndex = 0;
  card.style.cursor = "pointer";
  const abrirEvento = () => {
    window.location.href = "detalhes-evento-admin.html?evento_id=" + encodeURIComponent(ev.id || "");
  };
  card.addEventListener("click", abrirEvento);
  card.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") abrirEvento();
  });
  card.appendChild(info);
  lista.appendChild(card);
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

// ---------- Inicialização ----------
document.addEventListener("DOMContentLoaded", () => {
  carregarPerfil();
  carregarEventos(1, modoMeus);

  const input = document.querySelector(".pesquisa input");
  const botao = document.querySelector(".pesquisa button");
  if (input && botao) {
    botao.addEventListener("click", () => executarPesquisa(input.value));
    input.addEventListener("input", (e) => executarPesquisa(e.target.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        executarPesquisa(input.value);
      }
    });
  }

  const menuLinks = document.querySelectorAll(".menu nav a");
  const tituloPagina = document.querySelector(".conteudo h1");
  const subtituloPagina = document.getElementById("subtitulo-pagina");
  const textoVazio = document.querySelector(".estado-vazio p");

  const abas = {
    Eventos: {
      titulo: "Eventos",
      subtitulo: "Eventos mais recentes",
      vazio: "NÃO HÁ NENHUM EVENTO",
    },
    "Meus eventos": {
      titulo: "Meus eventos",
      subtitulo: "Eventos criados por você",
      vazio: "VOCÊ AINDA NÃO CRIOU NENHUM EVENTO",
    },
    "Minhas inscrições": {
      titulo: "Minhas inscrições",
      subtitulo: "Eventos em que você se inscreveu",
      vazio: "VOCÊ NÃO ESTÁ INSCRITO EM NENHUM EVENTO",
    },
    "Meus certificados": {
      titulo: "Meus certificados",
      subtitulo: "Certificados dos seus eventos",
      vazio: "VOCÊ AINDA NÃO POSSUI CERTIFICADOS",
    },
    Solicitações: {
      titulo: "Solicitações",
      subtitulo: "Solicitações de criação de eventos",
      vazio: "VOCÊ NÃO POSSUI NENHUMA SOLICITAÇÃO",
    },
  };

  menuLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      menuLinks.forEach((l) => l.classList.remove("ativo"));
      link.classList.add("ativo");

      const texto = link.textContent.trim();
      let chave = "Eventos";

      // "Criar novo evento" navega para a tela de criação
      if (texto.includes("Criar novo evento")) {
        window.location.href = "criareventos.html";
        return;
      }

      if (texto.includes("Meus eventos")) chave = "Meus eventos";
      else if (texto.includes("Minhas inscrições")) chave = "Minhas inscrições";
      else if (texto.includes("Certificados")) chave = "Meus certificados";
      else if (texto.includes("Solicitações")) chave = "Solicitações";

      if (abas[chave]) {
        if (tituloPagina) tituloPagina.textContent = abas[chave].titulo;
        if (subtituloPagina) subtituloPagina.textContent = abas[chave].subtitulo;
        if (textoVazio) textoVazio.textContent = abas[chave].vazio;
      }

      const lista = obterLista();
      if (chave === "Eventos") {
        modoMeus = false;
        termoAtual = "";
        if (input) input.value = "";
        carregarEventos(1, false);
      } else if (chave === "Meus eventos") {
        modoMeus = true;
        termoAtual = "";
        if (input) input.value = "";
        carregarEventos(1, true);
      } else if (chave === "Solicitações") {
        if (controllerEventos) controllerEventos.abort();
        const paginacao = document.getElementById("paginacao-eventos");
        if (paginacao) paginacao.remove();
        carregarSolicitacoes();
      } else if (lista) {
        if (controllerEventos) controllerEventos.abort();
        lista.innerHTML = "";
        const paginacao = document.getElementById("paginacao-eventos");
        if (paginacao) paginacao.remove();
        const vazio = obterEstadoVazio();
        if (vazio) vazio.style.display = "block";
      }
    });
  });

  const voltarTopo = document.querySelector(".voltar-topo");
  if (voltarTopo) {
    window.addEventListener("scroll", () => {
      voltarTopo.style.display = window.scrollY > 250 ? "block" : "none";
    });
    voltarTopo.style.display = "none";
  }
});

window.addEventListener("beforeunload", () => {
  if (controllerEventos) controllerEventos.abort();
});

// ---------- Modal / ações ----------
function abrirPerfil() {
  localStorage.setItem("paginaOrigem", "administrador.html");
  const modal = document.getElementById("modalPerfil");
  if (modal) modal.style.display = "flex";
}

function fecharPerfil() {
  const modal = document.getElementById("modalPerfil");
  if (modal) modal.style.display = "none";
}

function fecharPerfilFora(event) {
  if (event.target.id === "modalPerfil") fecharPerfil();
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") fecharPerfil();
});

function senhareset() {
  window.location.href = "redefinirsenha.html";
}

async function sair() {
  if (!(await Popup.confirm("Deseja realmente sair?"))) return;
  try {
    await fetch("/logout", { method: "POST", credentials: "include" });
  } catch (e) {
    console.error("Erro ao encerrar sessão:", e);
  }
  [
    "tipoUsuario",
    "matricula",
    "matriculaLogada",
    "fotoPerfil",
    "paginaOrigem",
  ].forEach((chave) => localStorage.removeItem(chave));
  window.location.href = "login.html";
}
