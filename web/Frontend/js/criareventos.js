// ============================================================================
// criareventos.js — criação de evento com imagem
// Preview, validação no cliente (início não pode ser após o fim), pop-ups no
// lugar de alert/confirm, optimistic UI com rollback e timeout.
// ============================================================================

const LIMITE_IMAGEM_MB = 2;
const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"];

document.addEventListener("DOMContentLoaded", async () => {
  const imagem = document.getElementById("imagem");
  const preview = document.getElementById("preview");
  const icone = document.querySelector(".area-imagem i");
  const form = document.getElementById("formEvento");

  // Pré-visualização com enquadramento: o usuário ajusta zoom/posição e
  // a imagem enviada já sai no corte que aparece na tela do evento.
  const zoom = document.getElementById("zoom-imagem");
  const areaRecorte = document.getElementById("area-recorte");
  let imagemOriginal = null;
  let urlImagem = "";
  let offsetX = 0;
  let offsetY = 0;

  function aplicarTransformacao() {
    if (!preview) return;
    preview.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${zoom ? zoom.value : 1})`;
  }

  if (imagem && preview) {
    imagem.addEventListener("change", () => {
      const arquivo = imagem.files[0];
      if (!arquivo) return;

      if (!TIPOS_IMAGEM.includes(arquivo.type)) {
        Popup.alert("Use uma imagem JPG, PNG, WEBP ou GIF.");
        imagem.value = "";
        return;
      }
      if (arquivo.size > LIMITE_IMAGEM_MB * 1024 * 1024) {
        Popup.alert(`A imagem deve ter no máximo ${LIMITE_IMAGEM_MB} MB.`);
        imagem.value = "";
        return;
      }

      if (urlImagem) URL.revokeObjectURL(urlImagem);
      urlImagem = URL.createObjectURL(arquivo);
      const carregada = new Image();
      carregada.onload = () => {
        imagemOriginal = carregada;
        preview.src = urlImagem;
        preview.style.display = "block";
        offsetX = 0;
        offsetY = 0;
        if (zoom) zoom.value = "1";
        aplicarTransformacao();
      };
      carregada.src = urlImagem;
    });
  }

  if (zoom) zoom.addEventListener("input", aplicarTransformacao);

  document.querySelectorAll("[data-mover]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const passo = 12;
      const direcao = botao.dataset.mover;
      if (direcao === "cima") offsetY -= passo;
      if (direcao === "baixo") offsetY += passo;
      if (direcao === "esquerda") offsetX -= passo;
      if (direcao === "direita") offsetX += passo;
      aplicarTransformacao();
    });
  });

  const centralizar = document.getElementById("centralizar-imagem");
  if (centralizar) {
    centralizar.addEventListener("click", () => {
      offsetX = 0;
      offsetY = 0;
      if (zoom) zoom.value = "1";
      aplicarTransformacao();
    });
  }

  // Cancelar deve sair da tela, não apenas limpar os campos.
  const cancelar = document.getElementById("cancelar-evento");
  if (cancelar) {
    cancelar.addEventListener("click", () => {
      const perfil = localStorage.getItem("tipoUsuario");
      window.location.href = perfil === "admin" ? "administrador.html" : "organizador.html";
    });
  }

  // Gera a imagem já no corte mostrado na prévia (formato 3:1).
  function imagemRecortada() {
    if (!imagemOriginal) return Promise.resolve(null);
    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      const base = Math.max(
        canvas.width / imagemOriginal.width,
        canvas.height / imagemOriginal.height
      );
      const escala = base * Number(zoom ? zoom.value : 1);
      const larguraDesenhada = imagemOriginal.width * escala;
      const alturaDesenhada = imagemOriginal.height * escala;
      const larguraPreview = areaRecorte ? areaRecorte.clientWidth : 300;
      const fator = canvas.width / larguraPreview;
      const x = (canvas.width - larguraDesenhada) / 2 + offsetX * fator;
      const y = (canvas.height - alturaDesenhada) / 2 + offsetY * fator;
      ctx.drawImage(imagemOriginal, x, y, larguraDesenhada, alturaDesenhada);
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.85);
    });
  }

  if (!form) {
    console.error("Formulário de criação de evento não encontrado na página.");
    return;
  }

  const btnSubmit = form.querySelector('button[type="submit"]');
  const textoOriginal = btnSubmit ? btnSubmit.textContent : "Criar Evento";

  // Card otimista: aparece na hora e é removido se o servidor falhar (rollback).
  function adicionarCardPendente(titulo) {
    const card = document.createElement("div");
    card.className = "card-pendente";
    card.setAttribute("aria-live", "polite");
    card.innerHTML = `
      <span class="spinner" aria-hidden="true"></span>
      <span><strong>${titulo || "Novo evento"}</strong> — enviando...</span>`;
    form.insertBefore(card, form.querySelector(".botoes"));
    return card;
  }

  const inputInicio = document.getElementById("inicio");
  const inputFim = document.getElementById("finaliza");
  if (inputInicio && inputFim) {
    inputInicio.addEventListener("change", () => {
      if (inputInicio.value) inputFim.min = inputInicio.value;
    });
  }

  function validarHorario() {
    const inicio = inputInicio ? inputInicio.value : "";
    const fim = inputFim ? inputFim.value : "";
    if (inicio && fim && inicio > fim) {
      return "A hora de início não pode ser posterior à hora de finalização.";
    }
    return null;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const erroHorario = validarHorario();
    if (erroHorario) {
      await Popup.alert(erroHorario, { titulo: "Horário inválido" });
      return;
    }

    let arquivoImagem = imagem && imagem.files[0];
    const recortada = await imagemRecortada();
    if (recortada && recortada.type === "image/jpeg" && recortada.size > 100) {
      arquivoImagem = new File([recortada], "evento-recortado.jpg", { type: "image/jpeg" });
    }
    if (!arquivoImagem) {
      await Popup.alert("Envie a imagem do evento.", { titulo: "Atenção" });
      return;
    }
    if (!TIPOS_IMAGEM.includes(arquivoImagem.type)) {
      await Popup.alert(
        "Formato de imagem inválido. Use JPG, PNG, WEBP ou GIF.",
        { titulo: "Atenção" }
      );
      return;
    }
    if (arquivoImagem.size > LIMITE_IMAGEM_MB * 1024 * 1024) {
      await Popup.alert(`A imagem deve ter no máximo ${LIMITE_IMAGEM_MB} MB.`, {
        titulo: "Atenção",
      });
      return;
    }

    const titulo = document.getElementById("titulo").value.trim();
    const dados = new FormData();
    dados.append("imagem", arquivoImagem);
    dados.append("titulo", titulo);
    dados.append("palestrante", document.getElementById("palestrante").value.trim());
    dados.append("organizador", document.getElementById("organizador").value.trim());
    dados.append("data_evento", document.getElementById("data").value);
    dados.append("hora_inicio", document.getElementById("inicio").value);
    dados.append("hora_fim", document.getElementById("finaliza").value);
    dados.append("local_eventos", document.getElementById("local").value.trim());
    dados.append("numero_vagas", document.getElementById("vagas").value);
    const comAtividades = document.getElementById("com-atividades");
    dados.append("com_atividades", comAtividades && comAtividades.checked ? "1" : "0");

    const cardPendente = adicionarCardPendente(titulo);
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Criando evento...";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch("/eventos", {
        method: "POST",
        credentials: "include", // envia o cookie de sessão
        body: dados,
        signal: controller.signal,
      });

      const resultado = await response.json();

      if (!response.ok || !resultado.success) {
        throw new Error(resultado.message || "Não foi possível criar o evento.");
      }

      if (resultado.solicitacao) {
        await Popup.success(
          "Solicitação enviada ao administrador. O evento será criado após a aprovação.",
          { titulo: "Solicitação enviada" }
        );
        window.location.href = "/organizador.html";
        return;
      }

      // O evento recém-criado abre a página que mostra suas atividades
      // (ou o estado "sem atividades", quando nenhuma foi cadastrada).
      let adicionarAtividade = false;
      if (comAtividades && comAtividades.checked) {
        adicionarAtividade = await Popup.confirm(
          "Evento criado com sucesso! Deseja cadastrar atividades agora?",
          { titulo: "Sucesso" }
        );
      }

      const eventoId = encodeURIComponent(resultado.id);
      window.location.href = adicionarAtividade
        ? `/criaratividade.html?evento_id=${eventoId}`
        : `/detalhes-evento-admin.html?evento_id=${eventoId}`;
    } catch (error) {
      // Rollback do card otimista.
      cardPendente.remove();
      if (error.name === "AbortError") {
        await Popup.alert("A criação do evento demorou demais. Tente novamente.", {
          titulo: "Tempo esgotado",
        });
      } else {
        console.error("Erro na requisição:", error);
        await Popup.alert(`Erro: ${error.message}`, { titulo: "Erro" });
      }
    } finally {
      clearTimeout(timer);
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = textoOriginal;
      }
    }
  });
});
