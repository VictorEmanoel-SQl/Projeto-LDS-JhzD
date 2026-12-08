// ============================================================================
// cadastro.js — cadastro de participante/organizador com redirecionamento
// ============================================================================

// Regras usadas tanto na checklist visual quanto na validação do envio
const TAMANHO_MINIMO_SENHA = 8;
const REGEX_MAIUSCULA = /[A-Z]/;
const REGEX_ESPECIAL = /[!@#$%^&*(),.?":{}|<>]/;

document.addEventListener("DOMContentLoaded", () => {
  const formCadastro = document.getElementById("formCadastro");
  if (!formCadastro) {
    console.error("Formulário de cadastro não encontrado na página.");
    return;
  }

  const btnSubmit = formCadastro.querySelector('button[type="submit"]');
  const textoOriginal = btnSubmit ? btnSubmit.textContent : "Cadastrar";

  // Checklist visual: usa exatamente as mesmas regras validadas no envio
  const inputSenhaCheck = document.getElementById("ocultar_senha");
  const inputConfirmarCheck = document.getElementById("confirmar");
  const itensChecklist = document.querySelectorAll("#requisitos-senha .requisito-item");

  function atualizarChecklistSenha() {
    const senhaAtual = inputSenhaCheck ? inputSenhaCheck.value : "";
    const confirmarAtual = inputConfirmarCheck ? inputConfirmarCheck.value : "";
    const resultados = {
      tamanho: senhaAtual.length >= TAMANHO_MINIMO_SENHA,
      maiuscula: REGEX_MAIUSCULA.test(senhaAtual),
      especial: REGEX_ESPECIAL.test(senhaAtual),
      coincidem: senhaAtual.length > 0 && senhaAtual === confirmarAtual,
    };

    itensChecklist.forEach((item) => {
      const ok = resultados[item.dataset.regra] === true;
      item.classList.toggle("requisito-ok", ok);
      item.classList.toggle("requisito-falta", !ok);
      const icone = item.querySelector(".requisito-icone");
      if (icone) icone.textContent = ok ? "✓" : "✗";
    });
  }

  if (inputSenhaCheck) {
    inputSenhaCheck.addEventListener("input", atualizarChecklistSenha);
  }
  if (inputConfirmarCheck) {
    inputConfirmarCheck.addEventListener("input", atualizarChecklistSenha);
  }
  atualizarChecklistSenha();

  async function processarCadastro() {
    const inputSenhaEl = document.getElementById("ocultar_senha");
    const inputConfirmarEl = document.getElementById("confirmar");
    const inputAnoEl = document.getElementById("ano");

    if (!inputSenhaEl || !inputConfirmarEl || !inputAnoEl) return;

    inputSenhaEl.setCustomValidity("");
    inputConfirmarEl.setCustomValidity("");
    inputAnoEl.setCustomValidity("");

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const matricula = document.getElementById("matricula").value.trim();
    const senha = inputSenhaEl.value;
    const confirmarSenha = inputConfirmarEl.value;

    const diaVal = document.getElementById("dia").value.trim();
    const mesVal = document.getElementById("mes").value.trim();
    const diaNum = parseInt(diaVal, 10);
    const mesNum = parseInt(mesVal, 10);
    const anoVal = parseInt(inputAnoEl.value, 10);

    if (!diaNum || diaNum < 1 || diaNum > 31 || !mesNum || mesNum < 1 || mesNum > 12) {
      await Popup.alert("Informe um dia e mês de nascimento válidos.", {
        titulo: "Data inválida",
      });
      return;
    }

    if (!anoVal || anoVal < 1900 || anoVal > 2020) {
      await Popup.alert("O ano de nascimento deve estar entre 1900 e 2020.", {
        titulo: "Ano inválido",
      });
      return;
    }

    const data_nascimento = `${anoVal}-${mesVal.padStart(2, "0")}-${diaVal.padStart(2, "0")}`;

    const regexMaiuscula = REGEX_MAIUSCULA;
    const regexEspecial = REGEX_ESPECIAL;

    if (senha.length < TAMANHO_MINIMO_SENHA) {
      await Popup.alert("A senha deve conter no mínimo 8 caracteres.", {
        titulo: "Senha fraca",
      });
      return;
    }
    if (!regexMaiuscula.test(senha)) {
      await Popup.alert("A senha deve conter pelo menos uma letra maiúscula.", {
        titulo: "Senha fraca",
      });
      return;
    }
    if (!regexEspecial.test(senha)) {
      await Popup.alert("A senha deve conter pelo menos um caractere especial.", {
        titulo: "Senha fraca",
      });
      return;
    }
    if (senha !== confirmarSenha) {
      await Popup.alert("As senhas digitadas não coincidem.", {
        titulo: "Senhas diferentes",
      });
      return;
    }

    const caminhoAtual = window.location.pathname;
    const endpoint =
      caminhoAtual.includes("Org") || caminhoAtual.toLowerCase().includes("organizador")
        ? "/cadastrar-organizador"
        : "/cadastrar-participante";

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Cadastrando...";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email, matricula, senha, data_nascimento }),
        signal: controller.signal,
      });

      const resultado = await response.json();

      if (response.ok && resultado.success) {
        await Popup.success(
          resultado.message || "Cadastro realizado com sucesso!",
          {
            titulo: "Cadastro confirmado!",
            okText: "Ir para o Login",
            redirectTo: "login.html",
          }
        );
        return;
      } else {
        await Popup.error(
          resultado.message || "Não foi possível realizar o cadastro.",
          { titulo: "Falha no cadastro" }
        );
      }
    } catch (error) {
      if (error.name === "AbortError") {
        await Popup.error("O cadastro demorou demais para responder. Tente novamente.", {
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
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = textoOriginal;
      }
    }
  }

  formCadastro.addEventListener("submit", (event) => {
    event.preventDefault();
    processarCadastro();
  });
});