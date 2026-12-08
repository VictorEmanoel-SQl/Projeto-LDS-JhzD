const matricula = document.getElementById("matricula");
const senha = document.getElementById("senha");
const enviar = document.getElementById("enviar");
const mostrarSenha = document.getElementById("icone-senha");
const iconimg = document.querySelector(".icone-senha img");

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const aviso = params.get("aviso");

  if (!aviso) return;

  window.history.replaceState({}, document.title, window.location.pathname);

  if (aviso === "login_necessario") {
    ["tipoUsuario", "matricula", "matriculaLogada", "fotoPerfil", "paginaOrigem"].forEach(
      (chave) => localStorage.removeItem(chave)
    );
    await Popup.alert("Você precisa fazer login para acessar essa página.", {
      titulo: "Acesso restrito",
    });
  } else if (aviso === "acesso_negado") {
    await Popup.error(
      "Você não tem permissão para acessar essa página. Entre com uma conta autorizada.",
      { titulo: "Acesso negado" }
    );
  }
});

if (mostrarSenha) {
  mostrarSenha.addEventListener("click", function () {
    if (senha.type === "password") {
      senha.type = "text";
      iconimg.src = "assets/icons/olhoaberto.svg";
    } else {
      senha.type = "password";
      iconimg.src = "assets/icons/olhofechado.svg";
    }
  });
}

const botao = document.getElementById("recuperacao-link");
if (botao) {
  botao.onclick = function (e) {
    e.preventDefault();
    localStorage.removeItem("paginaOrigem");
    window.location.href = "redefinirsenha.html";
  };
}

async function fazerLogin() {
  if (matricula.value.trim() === "" || senha.value === "") {
    await Popup.alert("Preencha todos os campos.");
    return;
  }

  const btnOriginalText = enviar.textContent;
  enviar.disabled = true;
  enviar.textContent = "Entrando...";

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch("/login", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        matricula: matricula.value.trim(),
        senha: senha.value,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const resultado = await response.json();

    if (response.ok && resultado.success) {
      localStorage.setItem("tipoUsuario", resultado.tipo);
      localStorage.setItem("matricula", resultado.matricula);
      localStorage.setItem("matriculaLogada", resultado.matricula);
      window.location.href = resultado.redirectTo;
    } else {
      await Popup.error(resultado.message || "Falha ao realizar login.", {
        titulo: "Falha no login",
      });
    }
  } catch (error) {
    if (error.name === "AbortError") {
      await Popup.error("O login demorou demais para responder. Tente novamente.", {
        titulo: "Tempo esgotado",
      });
    } else {
      console.error("Erro na requisição:", error);
      await Popup.error("Erro ao conectar com o servidor.", {
        titulo: "Erro de conexão",
      });
    }
  } finally {
    enviar.disabled = false;
    enviar.textContent = btnOriginalText;
  }
}

const formLogin = document.querySelector("form");
if (formLogin) {
  formLogin.addEventListener("submit", function (event) {
    event.preventDefault();
    fazerLogin();
  });
}

if (enviar) {
  enviar.addEventListener("click", function (event) {
    event.preventDefault();
    fazerLogin();
  });
}

const criarConta = document.getElementById("criarConta");
if (criarConta) {
  criarConta.addEventListener("click", function (event) {
    event.preventDefault();
    window.location.href = "escolherarea.html";
  });
}