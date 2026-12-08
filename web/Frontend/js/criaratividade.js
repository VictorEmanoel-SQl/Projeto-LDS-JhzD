// ============================================================================
// criaratividade.js — cadastro de atividade vinculada a um evento
// Preview, validação (início não pode ser após o fim), pop-ups no lugar de
// alert/confirm, optimistic UI com rollback e timeout.
// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {
  const imagem = document.getElementById("imagem");
  const preview = document.getElementById("preview");
  const icone = document.querySelector(".area-imagem i");
  const formAtividade = document.querySelector(".formulario");

  if (imagem && preview) {
    imagem.addEventListener("change", () => {
      const arquivo = imagem.files[0];
      if (!arquivo) return;
      if (!arquivo.type.startsWith("image/")) {
        Popup.alert("Selecione um arquivo de imagem.");
        imagem.value = "";
        return;
      }
      if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
      preview.src = URL.createObjectURL(arquivo);
      preview.style.display = "block";
      if (icone) icone.style.display = "none";
    });
  }

  // Remove o listener de reset pois o botão Cancelar agora navega de volta
  // (não usa mais type="reset")

  const params = new URLSearchParams(window.location.search);
  const eventoId = params.get("evento_id");

  if (!eventoId) {
    await Popup.alert("Nenhum evento vinculado. Crie um evento primeiro.", {
      titulo: "Atenção",
    });
    window.location.href = "criareventos.html";
    return;
  }

  // Botão Cancelar - volta para a página de detalhes do evento
  const btnCancelar = document.getElementById("cancelar-atividade");
  if (btnCancelar) {
    btnCancelar.addEventListener("click", () => {
      window.location.href = `detalhes-evento-admin.html?evento_id=${encodeURIComponent(eventoId)}`;
    });
  }

  if (!formAtividade) {
    console.error("Formulário de atividade não encontrado na página.");
    return;
  }

  const btnSubmit = formAtividade.querySelector('button[type="submit"]');
  const textoOriginal = btnSubmit ? btnSubmit.textContent : "Cadastrar";

  // Início não pode ser posterior ao fim: ao escolher o início, restringe o fim.
  const inputInicio = document.getElementById("inicio");
  const inputFim = document.getElementById("finaliza");
  if (inputInicio && inputFim) {
    inputInicio.addEventListener("change", () => {
      if (inputInicio.value) inputFim.min = inputInicio.value;
    });
  }

  function adicionarCardPendente(titulo) {
    const card = document.createElement("div");
    card.className = "card-pendente";
    card.setAttribute("aria-live", "polite");
    card.innerHTML = `
      <span class="spinner" aria-hidden="true"></span>
      <span><strong>${titulo || "Nova atividade"}</strong> — enviando...</span>`;
    formAtividade.insertBefore(card, formAtividade.querySelector(".botoes"));
    return card;
  }

  function validarHorario() {
    const inicio = inputInicio ? inputInicio.value : "";
    const fim = inputFim ? inputFim.value : "";
    if (inicio && fim && inicio > fim) {
      return "A hora de início não pode ser posterior à hora de finalização.";
    }
    return null;
  }

  formAtividade.addEventListener("submit", async (e) => {
    e.preventDefault();

    const erroHorario = validarHorario();
    if (erroHorario) {
      await Popup.alert(erroHorario, { titulo: "Horário inválido" });
      return;
    }

    const dadosAtividade = {
      evento_id: eventoId,
      titulo: document.getElementById("titulo").value.trim(),
      palestrante: document.getElementById("palestrante").value.trim(),
      organizador: document.getElementById("organizador").value.trim(),
      data_atividade: document.getElementById("data").value,
      hora_inicio: document.getElementById("inicio").value,
      hora_fim: document.getElementById("finaliza").value,
      local_atividade: document.getElementById("local").value.trim(),
      numero_vagas: document.getElementById("vagas").value,
      descricao: document.getElementById("descricao").value.trim(),
    };

    const cardPendente = adicionarCardPendente(dadosAtividade.titulo);
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Cadastrando...";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch("/atividades", {
        method: "POST",
        credentials: "include", // envia o cookie de sessão
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dadosAtividade),
        signal: controller.signal,
      });

      const resultado = await response.json();

      if (!response.ok || !resultado.success) {
        throw new Error(resultado.message || "Não foi possível cadastrar a atividade.");
      }

      cardPendente.remove();
      const outra = await Popup.confirm(
        "Atividade cadastrada com sucesso! Deseja cadastrar outra atividade para este evento?",
        { titulo: "Sucesso" }
      );
      if (outra) {
        formAtividade.reset();
      } else {
        window.location.href = `detalhes-evento-admin.html?evento_id=${encodeURIComponent(eventoId)}`;
      }
    } catch (error) {
      // Rollback do card otimista.
      cardPendente.remove();
      if (error.name === "AbortError") {
        await Popup.alert("O cadastro demorou demais. Tente novamente.", {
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
