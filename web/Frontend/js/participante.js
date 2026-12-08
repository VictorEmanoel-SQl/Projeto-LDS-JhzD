// ============================================================================
// participante.js — tela do participante
// Busca com paginação, skeleton, debounce, AbortController e timeout.
// ============================================================================

let controllerEventos = null;
let debounceTimer = null;
let termoAtual = "";
let paginaAtual = 1;
let abaAtual = "Eventos";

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
    window.location.href = "evento-atividades.html?evento_id=" + encodeURIComponent(ev.id || "");
  };
  card.addEventListener("click", abrirEvento);
  card.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") abrirEvento();
  });

  return card;
}
function renderizarEventos(
  eventos,
  mensagemVazia = "NENHUM EVENTO ENCONTRADO"
) {
  const lista = obterLista();
  const vazio = obterEstadoVazio();
  if (!lista) return;

  esconderSkeletons();
  lista.innerHTML = "";

  if (vazio) vazio.querySelectorAll(".btn-recarregar").forEach((b) => b.remove());

  if (!eventos.length) {
    if (vazio) {
      vazio.style.display = "block";
      const p = vazio.querySelector("p");
      if (p) p.textContent = mensagemVazia;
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
      carregarEventos(Number(btn.dataset.pagina));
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
  btn.onclick = () => recarregarAbaAtual();
}

function recarregarAbaAtual() {
  if (abaAtual === "Minhas inscrições") {
    carregarInscricoes();
  } else {
    carregarEventos(1);
  }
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

async function buscarEventos({ page = 1, busca = "" } = {}) {
  const controller = criarController();
  mostrarSkeletons();

  try {
    const params = new URLSearchParams({ page: String(page), limit: "12" });
    if (busca) params.set("busca", busca);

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

async function carregarEventos(page = 1) {
  if (abaAtual !== "Eventos") return;
  return buscarEventos({ page, busca: termoAtual });
}

// ---------- Minhas inscrições (dados reais do banco) ----------
function filtrarEventosInscritos(eventos, busca) {
  const termo = String(busca || "").trim().toLowerCase();
  if (!termo) return eventos;

  return eventos.filter((ev) =>
    [ev.titulo, ev.palestrante, ev.organizador, ev.local_eventos].some(
      (valor) => String(valor ?? "").toLowerCase().includes(termo)
    )
  );
}

async function carregarInscricoes(busca = termoAtual) {
  if (abaAtual !== "Minhas inscrições") return;

  const controller = criarController();
  mostrarSkeletons();

  try {
    const resposta = await fetch("/inscricoes/me", {
      credentials: "include",
      signal: controller.signal,
      cache: "no-store",
    });

    let resultado = null;
    try {
      resultado = await resposta.json();
    } catch (erro) {
      // Resposta sem JSON: tratado como falha abaixo.
    }

    if (!resposta.ok || !resultado || !resultado.success) {
      throw new Error(
        (resultado && resultado.message) || "Falha ao carregar suas inscrições."
      );
    }

    const ids = [
      ...new Set(
        (resultado.inscricoes || [])
          .map((item) => item.evento_id)
          .filter((id) => id !== null && id !== undefined)
      ),
    ];

    if (!ids.length) {
      renderizarEventos([], "VOCÊ NÃO ESTÁ INSCRITO EM NENHUM EVENTO");
      renderizarPaginacao(null);
      return;
    }

    // /eventos é paginado; buscar cada evento inscrito diretamente evita
    // perder inscrições que estejam em páginas não carregadas.
    const eventos = await Promise.all(
      ids.map(async (eventoId) => {
        try {
          const respostaEvento = await fetch(
            `/eventos/${encodeURIComponent(eventoId)}`,
            {
              credentials: "include",
              signal: controller.signal,
              cache: "no-store",
            }
          );
          const dados = await respostaEvento.json();
          return respostaEvento.ok && dados.success && dados.evento
            ? dados.evento
            : null;
        } catch (erro) {
          if (erro.name === "AbortError") throw erro;
          return null;
        }
      })
    );

    renderizarEventos(filtrarEventosInscritos(eventos.filter(Boolean), busca));
    renderizarPaginacao(null);
  } catch (erro) {
    if (erro.name === "AbortError") {
      if (controller.tempoEsgotado) {
        mostrarErroCarregamento("A busca demorou demais. Tente novamente.");
      }
      return;
    }
    console.error("Erro ao carregar inscrições:", erro);
    mostrarErroCarregamento(
      erro.message || "ERRO AO CARREGAR SUAS INSCRIÇÕES"
    );
  } finally {
    finalizarController(controller);
  }
}

function executarPesquisa(termo) {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    termoAtual = (termo || "").trim();
    if (abaAtual === "Minhas inscrições") {
      carregarInscricoes(termoAtual);
    } else {
      carregarEventos(1);
    }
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

// ---------- Inicialização ----------
document.addEventListener("DOMContentLoaded", () => {
  carregarPerfil();
  carregarEventos(1);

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
  const textoVazio = document.querySelector(".estado-vazio p");

  const abas = {
    Eventos: { titulo: "Eventos mais recentes", vazio: "NÃO HÁ NENHUM EVENTO" },
    "Minhas inscrições": {
      titulo: "Minhas inscrições",
      vazio: "VOCÊ NÃO ESTÁ INSCRITO EM NENHUM EVENTO",
    },
    "Meus certificados": {
      titulo: "Meus certificados",
      vazio: "VOCÊ AINDA NÃO POSSUI CERTIFICADOS",
    },
  };

  menuLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      menuLinks.forEach((l) => l.classList.remove("ativo"));
      link.classList.add("ativo");

      const texto = link.textContent.trim();
      let chave = "Eventos";
      if (texto.includes("Minhas inscrições")) chave = "Minhas inscrições";
      else if (texto.includes("Meus certificados")) chave = "Meus certificados";

      if (abas[chave]) {
        if (tituloPagina) tituloPagina.textContent = abas[chave].titulo;
        if (textoVazio) textoVazio.textContent = abas[chave].vazio;
      }

      abaAtual = chave;
      const lista = obterLista();
      if (chave === "Eventos") {
        termoAtual = "";
        if (input) input.value = "";
        carregarEventos(1);
      } else if (chave === "Minhas inscrições") {
        termoAtual = "";
        if (input) input.value = "";
        carregarInscricoes();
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
  localStorage.setItem("paginaOrigem", "participante.html");
  const modal = document.getElementById("modalPerfil");
  if (modal) modal.style.display = "flex";
}

// Alias mantido por versões anteriores do HTML.
function abrirPerfilModal() {
  abrirPerfil();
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
