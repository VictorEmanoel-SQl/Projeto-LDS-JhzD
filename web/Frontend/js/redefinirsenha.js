// Regras usadas tanto na checklist visual quanto na validação do envio
const TAMANHO_MINIMO_SENHA = 8;
const REGEX_MAIUSCULA = /[A-Z]/;
const REGEX_ESPECIAL = /[!@#$%^&*(),.?":{}|<>]/;

document.addEventListener("DOMContentLoaded", () => {
  const inputMatricula = document.getElementById("matricula");
  if (inputMatricula) {
    inputMatricula.addEventListener("input", (e) => {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 14);
    });
  }

  // A checklist também reage ao campo de confirmação
  const inputConfirmar = document.getElementById("confirmarSenha");
  if (inputConfirmar) {
    inputConfirmar.addEventListener("input", senha);
  }
  senha();
});

function obterDestinoRetorno() {
  const logado =
    localStorage.getItem("matriculaLogada") || localStorage.getItem("matricula");
  const origem = localStorage.getItem("paginaOrigem");
  if (logado && origem) return origem;
  return "login.html";
}

function senha() {
  const inputSenha = document.getElementById("novaSenha");
  const inputConfirmar = document.getElementById("confirmarSenha");

  const valor = inputSenha ? inputSenha.value : "";
  const confirmacao = inputConfirmar ? inputConfirmar.value : "";

  // IDs antigos mantidos para compatibilidade com o código existente
  const resultados = {
    simboloEspecial: REGEX_ESPECIAL.test(valor),
    letraMaiuscula: REGEX_MAIUSCULA.test(valor),
    quantidade: valor.length >= TAMANHO_MINIMO_SENHA,
    senhasCoincidem: valor.length > 0 && valor === confirmacao,
  };

  Object.entries(resultados).forEach(([id, ok]) => {
    const item = document.getElementById(id);
    if (!item) return;

    item.classList.toggle("requisito-ok", ok);
    item.classList.toggle("requisito-falta", !ok);

    const icone = item.querySelector(".requisito-icone");
    if (icone) icone.textContent = ok ? "✓" : "✗";
  });
}

function mostrarSenha(idInput, idOlho) {
  const input = document.getElementById(idInput);
  const botao = document.getElementById(idOlho);

  if (!input || !botao) return;

  const iconimg = botao.parentElement.querySelector(".icone-senha img") || botao.querySelector("img");
  const visivel = input.type === "text";

  input.type = visivel ? "password" : "text";
  if (iconimg) {
    iconimg.src = visivel
      ? "assets/icons/olhofechado.svg"
      : "assets/icons/olhoaberto.svg";
  }
  botao.setAttribute("aria-label", visivel ? "Mostrar senha" : "Ocultar senha");
  botao.setAttribute("aria-pressed", String(!visivel));
}

async function salvarSenha(event) {
  if (event) event.preventDefault();

  const inputMatricula = document.getElementById("matricula");
  const inputNova = document.getElementById("novaSenha");
  const inputConfirmar = document.getElementById("confirmarSenha");

  if (!inputMatricula || !inputNova || !inputConfirmar) {
    await Popup.error("Campos de entrada não foram encontrados.");
    return;
  }

  const matricula = inputMatricula.value.trim();
  const novaSenha = inputNova.value;
  const confirmarSenha = inputConfirmar.value;

  if (!/^\d{8,14}$/.test(matricula)) {
    await Popup.alert("A matrícula deve conter entre 8 e 14 dígitos numéricos.");
    return;
  }

  const temEspecial = REGEX_ESPECIAL;
  const temMaiuscula = REGEX_MAIUSCULA;
  const temTamanhoMinimo = novaSenha.length >= TAMANHO_MINIMO_SENHA;

  if (!temTamanhoMinimo) {
    await Popup.alert("A senha precisa ter no mínimo 8 caracteres.");
    return;
  }

  if (!temMaiuscula.test(novaSenha)) {
    await Popup.alert("A senha precisa ter pelo menos uma letra maiúscula (A - Z).");
    return;
  }

  if (!temEspecial.test(novaSenha)) {
    await Popup.alert("A senha precisa ter pelo menos um caractere especial (@ $ % !).");
    return;
  }

  if (novaSenha !== confirmarSenha) {
    await Popup.alert("As senhas não coincidem. Digite novamente.");
    return;
  }

  const botao = document.querySelector(".btn-salvar");
  const textoOriginal = botao ? botao.textContent : "Salvar";
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Salvando...";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch("/reset-senha", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        matricula,
        novaSenha,
      }),
      signal: controller.signal,
    });

    const resultado = await response.json();

    if (response.ok && resultado.success) {
      const destino = obterDestinoRetorno();
      await Popup.success(resultado.message || "Senha redefinida com sucesso!", {
        titulo: "Senha atualizada!",
        okText: destino === "login.html" ? "Ir para o Login" : "Voltar ao Painel",
        redirectTo: destino,
      });
      return;
    } else {
      await Popup.error(resultado.message || "Não foi possível redefinir a senha.", {
        titulo: "Erro",
      });
    }
  } catch (error) {
    if (error.name === "AbortError") {
      await Popup.error("A operação demorou demais. Tente novamente.", {
        titulo: "Tempo esgotado",
      });
    } else {
      console.error("Erro na requisição:", error);
      await Popup.error("Erro de comunicação com o servidor.", {
        titulo: "Erro de conexão",
      });
    }
  } finally {
    clearTimeout(timer);
    if (botao) {
      botao.disabled = false;
      botao.textContent = textoOriginal;
    }
  }
}

function voltarInicio() {
  window.location.href = obterDestinoRetorno();
}