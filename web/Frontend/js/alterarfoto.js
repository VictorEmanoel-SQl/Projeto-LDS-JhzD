const LIMITE_IMAGEM_MB = 2;
let controllerFoto = null;

function obterPaginaPainel() {
  const origem = localStorage.getItem("paginaOrigem");
  if (origem) return origem;
  const tipo = localStorage.getItem("tipoUsuario");
  return tipo === "organizador" || tipo === "admin"
    ? "organizador.html"
    : "participante.html";
}

document.addEventListener("DOMContentLoaded", () => {
  const inputFoto = document.getElementById("fotoPerfil");
  const previewFoto = document.getElementById("previewFoto");
  const iconePadrao = document.getElementById("iconeUsuarioPadrao");

  if (inputFoto && previewFoto) {
    inputFoto.addEventListener("change", () => {
      const arquivo = inputFoto.files[0];
      if (!arquivo) return;

      if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(arquivo.type)) {
        Popup.alert("Use uma imagem JPG, PNG, WEBP ou GIF.");
        inputFoto.value = "";
        return;
      }
      if (arquivo.size > LIMITE_IMAGEM_MB * 1024 * 1024) {
        Popup.alert(`A imagem deve ter no máximo ${LIMITE_IMAGEM_MB} MB.`);
        inputFoto.value = "";
        return;
      }

      if (controllerFoto) controllerFoto.abort();

      if (previewFoto.src.startsWith("blob:")) URL.revokeObjectURL(previewFoto.src);
      previewFoto.src = URL.createObjectURL(arquivo);
      previewFoto.style.display = "block";
      if (iconePadrao) iconePadrao.style.display = "none";
    });
  }
});

async function salvarFoto(event) {
  if (event) event.preventDefault();

  const inputFoto = document.getElementById("fotoPerfil");
  if (!inputFoto || !inputFoto.files.length) {
    await Popup.alert("Por favor, selecione uma imagem para a foto de perfil.");
    return;
  }

  const botao = document.querySelector("button.salvar");
  const textoOriginal = botao ? botao.textContent : "Salvar";

  const formData = new FormData();
  formData.append("foto", inputFoto.files[0]);

  const matricula =
    localStorage.getItem("matriculaLogada") || localStorage.getItem("matricula");
  if (matricula) formData.append("matricula", matricula);

  if (controllerFoto) controllerFoto.abort();
  controllerFoto = new AbortController();
  const timer = setTimeout(() => controllerFoto.abort(), 60000);

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Salvando...";
  }

  try {
    const response = await fetch("/alterar-foto", {
      method: "POST",
      credentials: "include",
      body: formData,
      signal: controllerFoto.signal,
    });

    const resultado = await response.json();

    if (!response.ok || !resultado.success) {
      throw new Error(resultado.message || "Não foi possível alterar a foto.");
    }

    if (resultado.foto_perfil) {
      localStorage.setItem("fotoPerfil", resultado.foto_perfil);
    }

    const destino = obterPaginaPainel();
    await Popup.success(
      resultado.message || "Foto de perfil alterada com sucesso!",
      {
        titulo: "Foto atualizada!",
        okText: "Voltar ao Painel",
        redirectTo: destino,
      }
    );
  } catch (error) {
    if (error.name === "AbortError") {
      await Popup.error("O envio demorou demais. Tente novamente.", {
        titulo: "Tempo esgotado",
      });
    } else {
      console.error("Erro na requisição:", error);
      await Popup.error(error.message || "Erro ao alterar foto.", {
        titulo: "Erro",
      });
    }
  } finally {
    clearTimeout(timer);
    controllerFoto = null;
    if (botao) {
      botao.disabled = false;
      botao.textContent = textoOriginal;
    }
  }
}

function voltarInicio() {
  window.location.href = obterPaginaPainel();
}