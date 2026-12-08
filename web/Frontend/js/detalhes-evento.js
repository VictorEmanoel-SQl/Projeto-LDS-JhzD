// detalhes-evento.js - detalhe do evento e estado de inscrição do participante

(function inicializar() {
  const id = EventoComum.obterEventoId();
  let inscrito = false;

  function definirTexto(seletor, texto) {
    const elemento = document.querySelector(seletor);
    if (elemento) elemento.textContent = texto;
  }

  function atualizarBotao() {
    const botao = document.getElementById("btn-inscricao");
    if (!botao) return;
    botao.textContent = inscrito ? "Cancelar inscrição" : "Inscreva-se";
    botao.classList.toggle("inscrito", inscrito);
  }

  // O estado da inscrição vem do banco, não do localStorage.
  async function carregarInscricoes() {
    try {
      const resposta = await fetch("/inscricoes/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (!resposta.ok) return;

      const dados = await resposta.json();
      if (!dados.success) return;

      inscrito = (dados.inscricoes || []).some(
        (item) =>
          String(item.evento_id) === String(id) &&
          (item.atividade_id === null || item.atividade_id === undefined)
      );
    } catch (erro) {
      console.warn("Não foi possível carregar as inscrições:", erro);
    }
  }

  async function enviarInscricao(inscritoAtualmente) {
    const resposta = await fetch("/inscricoes", {
      method: inscritoAtualmente ? "DELETE" : "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evento_id: id }),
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

  async function carregar() {
    const evento = await EventoComum.carregarEvento(id);
    await carregarInscricoes();

    definirTexto("#titulo-evento", evento.titulo || "Evento");
    definirTexto("#data-evento", EventoComum.formatarData(evento.data_evento));
    definirTexto("#local-evento", evento.local_eventos || "");
    definirTexto("#publico-evento", evento.palestrante || "—");
    const inicio = EventoComum.formatarHora(evento.hora_inicio);
    const fim = EventoComum.formatarHora(evento.hora_fim);
    definirTexto("#duracao-evento", inicio && fim ? `${inicio} - ${fim}` : "—");

    const imagem = document.getElementById("imagem-evento");
    if (imagem) imagem.src = EventoComum.imagemEvento(evento);

    const link = document.getElementById("ver-atividades");
    if (link) {
      link.href = `evento-atividades.html?evento_id=${encodeURIComponent(evento.id || id)}`;
    }

    atualizarBotao();

    const botao = document.getElementById("btn-inscricao");
    if (botao) {
      botao.addEventListener("click", async () => {
        const inscritoAtualmente = inscrito;

        if (inscritoAtualmente) {
          const confirmado = await Popup.confirm(
            "Deseja realmente cancelar sua inscrição neste evento?"
          );
          if (!confirmado) return;
        }

        botao.disabled = true;
        try {
          await enviarInscricao(inscritoAtualmente);
          inscrito = !inscritoAtualmente;
          await Popup.success(
            inscrito
              ? "Inscrição realizada com sucesso!"
              : "Inscrição cancelada."
          );
          atualizarBotao();
        } catch (erro) {
          console.error("Erro ao atualizar inscrição:", erro);
          await Popup.error(
            erro.message || "Não foi possível atualizar a inscrição."
          );
        } finally {
          botao.disabled = false;
        }
      });
    }
  }

  const voltar = document.getElementById("voltar");
  if (voltar) {
    voltar.addEventListener("click", () => EventoComum.voltar("participante.html"));
  }

  carregar();
})();
