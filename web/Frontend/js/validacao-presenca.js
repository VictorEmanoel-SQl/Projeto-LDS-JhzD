// validacao-presenca.js - lista de participantes e controle de presença

(function inicializar() {
  const id = EventoComum.obterEventoId();
  let participantes = [];
  let termo = "";

  const CHAVE = `presencaEvento_${id || "geral"}`;

  function carregarParticipantes() {
    // A lista começa vazia: só aparece quem foi adicionado pelo organizador/admin.
    try {
      const salvos = JSON.parse(localStorage.getItem(CHAVE) || "[]");
      participantes = Array.isArray(salvos) ? salvos : [];
    } catch (erro) {
      participantes = [];
    }
  }

  function salvar() {
    localStorage.setItem(CHAVE, JSON.stringify(participantes));
  }

  function atualizarContadores() {
    const presentes = participantes.filter((p) => p.status === "presente").length;
    const ausentes = participantes.filter((p) => p.status === "ausente").length;
    const elPresentes = document.getElementById("total-presentes");
    const elAusentes = document.getElementById("total-ausentes");
    if (elPresentes) elPresentes.textContent = String(presentes);
    if (elAusentes) elAusentes.textContent = String(ausentes);
  }

  function criarLinha(participante, indice) {
    const linha = document.createElement("div");
    linha.className = "participante";

    const dados = document.createElement("div");
    const nome = document.createElement("strong");
    nome.textContent = participante.nome;
    const email = document.createElement("small");
    email.textContent = participante.email;
    dados.append(nome, email);
    linha.appendChild(dados);

    const acoes = document.createElement("div");
    acoes.className = "participante-acoes";

    const presente = document.createElement("button");
    presente.type = "button";
    presente.textContent = "Presente";
    presente.classList.toggle("presente", participante.status === "presente");
    presente.addEventListener("click", () => {
      participantes[indice].status = "presente";
      salvar();
      renderizar();
    });

    const ausente = document.createElement("button");
    ausente.type = "button";
    ausente.textContent = "Ausente";
    ausente.classList.toggle("ausente", participante.status === "ausente");
    ausente.addEventListener("click", () => {
      participantes[indice].status = "ausente";
      salvar();
      renderizar();
    });

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "remover";
    remover.textContent = "Remover";
    remover.addEventListener("click", async () => {
      const confirmado = await Popup.confirm(`Remover ${participante.nome} da lista?`);
      if (!confirmado) return;
      participantes.splice(indice, 1);
      salvar();
      renderizar();
    });

    acoes.append(presente, ausente, remover);
    linha.appendChild(acoes);
    return linha;
  }

  function renderizar() {
    const lista = document.getElementById("lista-participantes");
    if (!lista) return;
    lista.innerHTML = "";
    atualizarContadores();

    const filtrados = participantes
      .map((participante, indice) => ({ participante, indice }))
      .filter(({ participante }) =>
        `${participante.nome} ${participante.email}`
          .toLocaleLowerCase("pt-BR")
          .includes(termo.toLocaleLowerCase("pt-BR"))
      );

    if (!filtrados.length) {
      const vazio = document.createElement("p");
      vazio.textContent = participantes.length
        ? "Nenhum participante encontrado para a busca."
        : "Nenhum participante se cadastrou nesse evento.";
      lista.appendChild(vazio);
      return;
    }

    filtrados.forEach(({ participante, indice }) =>
      lista.appendChild(criarLinha(participante, indice))
    );
  }

  async function carregar() {
    const evento = await EventoComum.carregarEvento(id);
    const titulo = document.getElementById("nome-evento");
    if (titulo) titulo.textContent = evento.titulo || "Evento";
    carregarParticipantes();
    renderizar();
  }

  const formulario = document.getElementById("form-participante");
  if (formulario) {
    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const nome = document.getElementById("nome").value.trim();
      const email = document.getElementById("email").value.trim();
      if (!nome || !email) return;

      participantes.push({ nome, email, status: "ausente" });
      salvar();
      formulario.reset();
      termo = "";
      const busca = document.getElementById("busca-participantes");
      if (busca) busca.value = "";
      renderizar();
      await Popup.success("Participante adicionado à lista.");
    });
  }

  const botaoTopo = document.getElementById("btn-adicionar-topo");
  if (botaoTopo) {
    botaoTopo.addEventListener("click", () => {
      const campo = document.getElementById("nome");
      if (campo) {
        campo.focus();
        campo.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }

  const busca = document.getElementById("busca-participantes");
  if (busca) {
    busca.addEventListener("input", () => {
      termo = busca.value.trim();
      renderizar();
    });
  }

  const voltar = document.getElementById("voltar");
  if (voltar) {
    voltar.addEventListener("click", () => {
      const alvo = `detalhes-evento-admin.html?evento_id=${encodeURIComponent(id)}`;
      const origem = localStorage.getItem("paginaOrigem");
      if (origem) {
        localStorage.removeItem("paginaOrigem");
        window.location.href = origem;
      } else {
        window.location.href = alvo;
      }
    });
  }

  carregar();
})();
