// detalhes-evento-admin.js - gerenciamento de um evento (organizador/admin)

(function inicializar() {
  const id = EventoComum.obterEventoId();

  function definirTexto(seletor, texto) {
    const elemento = document.querySelector(seletor);
    if (elemento) elemento.textContent = texto;
  }

  function duracao(evento) {
    const inicio = EventoComum.formatarHora(evento.hora_inicio);
    const fim = EventoComum.formatarHora(evento.hora_fim);
    return inicio && fim ? `${inicio} - ${fim}` : "â€”";
  }

  function criarAtividade(atividade) {
    const artigo = document.createElement("article");
    artigo.className = "atividade atividade-admin";

    const imagem = document.createElement("img");
    imagem.src = "assets/fundo-480.webp";
    imagem.alt = atividade.titulo || "Atividade";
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
    [
      ["fa-regular fa-calendar", EventoComum.formatarData(atividade.data_atividade)],
      ["fa-regular fa-clock", duracao(atividade)],
      ["fa-solid fa-location-dot", atividade.local_atividade || ""],
      ["fa-solid fa-users", atividade.organizador || atividade.palestrante || ""],
    ].forEach(([icone, texto]) => {
      if (!texto) return;
      const span = document.createElement("span");
      span.innerHTML = `<i class="${icone}" aria-hidden="true"></i>`;
      span.appendChild(document.createTextNode(texto));
      dados.appendChild(span);
    });
    detalhes.appendChild(dados);

    const botoes = document.createElement("div");
    botoes.className = "botoes-atividade";

    const editar = document.createElement("button");
    editar.type = "button";
    editar.textContent = "Editar";
    editar.addEventListener("click", () =>
      Popup.alert("A ediÃ§Ã£o de atividades ainda nÃ£o estÃ¡ disponÃ­vel.")
    );

    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.textContent = "Cancelar";
    cancelar.addEventListener("click", async () => {
      const confirmado = await Popup.confirm(`Deseja realmente cancelar a atividade "${titulo.textContent}"?`);
      if (!confirmado) return;
      try {
        const resposta = await fetch(`/atividades/${encodeURIComponent(atividade.id)}`, {
          method: "DELETE",
          credentials: "include",
        });
        const resultado = await resposta.json();
        if (!resposta.ok || !resultado.success) {
          throw new Error(resultado.message || "NÃ£o foi possÃ­vel cancelar a atividade.");
        }
        artigo.remove();
        await Popup.success("Atividade cancelada.");
      } catch (erro) {
        await Popup.error(erro.message, { titulo: "Erro" });
      }
    });

    const inscricao = document.createElement("button");
    inscricao.type = "button";
    inscricao.textContent = inscricoes.has(String(atividade.id)) ? "Inscrito" : "Inscreva-se";
    inscricao.classList.toggle("inscrito", inscricoes.has(String(atividade.id)));
    inscricao.addEventListener("click", async () => {
      const chave = String(atividade.id);
      if (inscricoes.has(chave)) {
        const confirmado = await Popup.confirm("Deseja realmente cancelar a inscriÃ§Ã£o nesta atividade?");
        if (!confirmado) return;
        inscricoes.delete(chave);
      } else {
        inscricoes.add(chave);
      }
      localStorage.setItem("inscricoesAtividades", JSON.stringify([...inscricoes]));
      inscricao.textContent = inscricoes.has(chave) ? "Inscrito" : "Inscreva-se";
      inscricao.classList.toggle("inscrito", inscricoes.has(chave));
    });

    botoes.append(editar, cancelar, inscricao);
    detalhes.appendChild(botoes);
    artigo.appendChild(detalhes);
    return artigo;
  }

  const inscricoes = new Set(
    JSON.parse(localStorage.getItem("inscricoesAtividades") || "[]")
  );

  async function carregar() {
    const [evento, atividades] = await Promise.all([
      EventoComum.carregarEvento(id),
      EventoComum.carregarAtividades(id),
    ]);
    const eventoId = encodeURIComponent(evento.id || id);

    definirTexto("#titulo-evento", evento.titulo || "Evento");
    definirTexto("#data-evento", EventoComum.formatarData(evento.data_evento));
    definirTexto("#local-evento", evento.local_eventos || "");
    definirTexto("#duracao-evento", duracao(evento));
    definirTexto("#info-organizador", evento.organizador || "â€”");
    definirTexto("#info-data", EventoComum.formatarData(evento.data_evento));
    definirTexto("#info-palestrante", evento.palestrante || "â€”");
    definirTexto("#publico-evento", evento.palestrante || "â€”");
    definirTexto("#info-horario", duracao(evento));
    definirTexto("#info-local", evento.local_eventos || "â€”");
    definirTexto("#info-carga", duracao(evento));

    const imagem = document.getElementById("imagem-evento");
    if (imagem) imagem.src = EventoComum.imagemEvento(evento);

    const validar = document.getElementById("btn-validar");
    if (validar) {
      validar.addEventListener("click", () => {
        window.location.href = `validacao-presenca.html?evento_id=${eventoId}`;
      });
    }

    const adicionar = document.getElementById("btn-adicionar-atividade");
    if (adicionar) {
      adicionar.addEventListener("click", () => {
        window.location.href = `criaratividade.html?evento_id=${eventoId}`;
      });
    }

    const editar = document.getElementById("btn-editar");
    if (editar) {
      editar.addEventListener("click", () => {
        window.location.href = `editareventos.html?evento_id=${eventoId}`;
      });
    }

    const cancelar = document.getElementById("btn-cancelar");
    if (cancelar) {
      cancelar.addEventListener("click", async () => {
        const confirmado = await Popup.confirm(`Deseja realmente cancelar o evento "${evento.titulo}"?`);
        if (!confirmado) return;
        try {
          const resposta = await fetch(`/eventos/${encodeURIComponent(eventoId)}`, {
            method: "DELETE",
            credentials: "include",
          });
          const resultado = await resposta.json();
          if (!resposta.ok || !resultado.success) {
            throw new Error(resultado.message || "NÃ£o foi possÃ­vel cancelar o evento.");
          }
          await Popup.success("Evento cancelado com sucesso!", { titulo: "Evento cancelado" });
          const destino = localStorage.getItem("tipoUsuario") === "admin"
            ? "administrador.html"
            : "organizador.html";
          window.location.href = destino;
        } catch (erro) {
          await Popup.error(erro.message, { titulo: "Erro" });
        }
      });
    }

    const lista = document.getElementById("lista-atividades");
    if (!lista) return;
    lista.innerHTML = "";
    if (!atividades.length) {
      const vazio = document.createElement("p");
      vazio.className = "estado-vazio-atividades";
      vazio.textContent = "Nenhuma atividade cadastrada.";
      lista.appendChild(vazio);
      return;
    }
    atividades.forEach((atividade) => lista.appendChild(criarAtividade(atividade)));
  }

  const voltar = document.getElementById("voltar");
  if (voltar) {
    voltar.addEventListener("click", () => {
    const destino = localStorage.getItem("tipoUsuario") === "admin"
      ? "administrador.html"
      : "organizador.html";
    EventoComum.voltar(destino);
  });
  }

  carregar();
})();


