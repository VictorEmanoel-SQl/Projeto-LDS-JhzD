// evento-atividades.js - evento do participante com a lista de atividades

(function inicializar() {
  const id = EventoComum.obterEventoId();
  const inscricoes = new Set();

  function chaveInscricao(atividadeId) {
    return `${id}:${atividadeId}`;
  }

  function definirTexto(seletor, texto) {
    const elemento = document.querySelector(seletor);
    if (elemento) elemento.textContent = texto;
  }

  // Estado vindo do banco: nenhum dado de inscrição fica no localStorage.
  async function carregarInscricoes() {
    try {
      const resposta = await fetch("/inscricoes/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (!resposta.ok) return;

      const dados = await resposta.json();
      if (!dados.success) return;

      inscricoes.clear();
      (dados.inscricoes || []).forEach((item) => {
        if (
          String(item.evento_id) === String(id) &&
          item.atividade_id !== null &&
          item.atividade_id !== undefined
        ) {
          inscricoes.add(chaveInscricao(item.atividade_id));
        }
      });
    } catch (erro) {
      console.warn("Não foi possível carregar as inscrições:", erro);
    }
  }

  async function enviarInscricao(atividadeId, inscrito) {
    const resposta = await fetch("/inscricoes", {
      method: inscrito ? "DELETE" : "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evento_id: id, atividade_id: atividadeId }),
    });

    let dados = null;
    try {
      dados = await resposta.json();
    } catch (erro) {
      // Resposta sem JSON: tratado como falha abaixo.
    }

    if (!resposta.ok || !dados || !dados.success) {
      throw new Error(
        (dados && dados.message) || "Não foi possível atualizar a inscrição."
      );
    }
  }

  function criarAtividade(atividade) {
    const artigo = document.createElement("article");
    artigo.className = "atividade";

    const imagem = document.createElement("img");
    imagem.src = "assets/fundo-480.webp";
    imagem.alt = atividade.titulo || "Atividade do evento";
    imagem.loading = "lazy";
    imagem.decoding = "async";
    artigo.appendChild(imagem);

    const detalhes = document.createElement("div");
    detalhes.className = "atividade-detalhes";

    const titulo = document.createElement("h3");
    titulo.textContent = atividade.titulo || "Atividade";
    detalhes.appendChild(titulo);

    const dados = document.createElement("div");
    dados.className = "dados-atividade";
    const linhas = [
      ["fa-regular fa-calendar", EventoComum.formatarData(atividade.data_atividade)],
      ["fa-regular fa-clock", `${EventoComum.formatarHora(atividade.hora_inicio)} - ${EventoComum.formatarHora(atividade.hora_fim)}`],
      ["fa-solid fa-location-dot", atividade.local_atividade || ""],
    ];
    linhas.forEach(([icone, texto]) => {
      if (!texto) return;
      const span = document.createElement("span");
      span.innerHTML = `<i class="${icone}" aria-hidden="true"></i>`;
      span.appendChild(document.createTextNode(texto));
      dados.appendChild(span);
    });
    detalhes.appendChild(dados);

    const publico = document.createElement("div");
    publico.className = "publico";
    publico.innerHTML = '<i class="fa-solid fa-users" aria-hidden="true"></i>';
    publico.appendChild(document.createTextNode(atividade.palestrante || "Público Aberto"));
    detalhes.appendChild(publico);

    const rodape = document.createElement("div");
    rodape.className = "rodape-atividade";

    const botao = document.createElement("button");
    botao.type = "button";
    const chave = chaveInscricao(atividade.id);
    const atualizarBotao = () => {
      const inscrito = inscricoes.has(chave);
      botao.textContent = inscrito ? "Inscrito" : "Inscreva-se";
      botao.classList.toggle("inscrito", inscrito);
    };
    atualizarBotao();

    botao.addEventListener("click", async () => {
      const inscrito = inscricoes.has(chave);

      if (inscrito) {
        const confirmado = await Popup.confirm(
          "Deseja realmente cancelar sua inscrição nesta atividade?"
        );
        if (!confirmado) return;
      }

      botao.disabled = true;
      try {
        await enviarInscricao(atividade.id, inscrito);
        if (inscrito) {
          inscricoes.delete(chave);
          await Popup.success("Inscrição cancelada.");
        } else {
          inscricoes.add(chave);
          await Popup.success("Inscrição realizada com sucesso!");
        }
        atualizarBotao();
      } catch (erro) {
        console.error("Erro ao atualizar inscrição:", erro);
        await Popup.error(erro.message || "Não foi possível atualizar a inscrição.");
      } finally {
        botao.disabled = false;
      }
    });

    rodape.appendChild(botao);
    detalhes.appendChild(rodape);
    artigo.appendChild(detalhes);
    return artigo;
  }

  async function carregar() {
    const [evento, atividades] = await Promise.all([
      EventoComum.carregarEvento(id),
      EventoComum.carregarAtividades(id),
    ]);
    await carregarInscricoes();

    const linkDetalhes = document.getElementById("ver-detalhes");
    if (linkDetalhes) {
      linkDetalhes.href = `detalhes-evento.html?evento_id=${encodeURIComponent(evento.id || id)}`;
    }

    definirTexto("#titulo-evento", evento.titulo || "Evento");
    definirTexto("#data-evento", EventoComum.formatarData(evento.data_evento));
    definirTexto("#local-evento", evento.local_eventos || "");

    const imagem = document.getElementById("banner-evento");
    if (imagem) imagem.src = EventoComum.imagemEvento(evento);

    const lista = document.getElementById("lista-atividades");
    if (!lista) return;
    lista.innerHTML = "";

    if (!atividades.length) {
      const vazio = document.createElement("p");
      vazio.className = "estado-vazio-atividades";
      vazio.textContent = "Nenhuma atividade cadastrada para este evento.";
      lista.appendChild(vazio);
      return;
    }

    atividades.forEach((atividade) => lista.appendChild(criarAtividade(atividade)));
  }

  const voltar = document.getElementById("voltar");
  if (voltar) {
    voltar.addEventListener("click", () => EventoComum.voltar("participante.html"));
  }

  carregar();
})();
