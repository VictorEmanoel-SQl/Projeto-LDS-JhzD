// ============================================================================
// adicionaradm.js — cadastro/promoção de administrador
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("formAdicionarAdm");
  const btnSubmit = form.querySelector('button[type="submit"]');
  const textoOriginal = btnSubmit ? btnSubmit.textContent : "Adicionar";

  if (!form) {
    console.error("Formulário de adicionar administrador não encontrado.");
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const confirmar = document.getElementById("confirmar").value;
    const matricula = document.getElementById("matricula").value.trim();
    const dataNascimento = document.getElementById("data_nascimento").value;
    const nivel = document.getElementById("nivel").value;

    if (!nome || !email || !senha || !confirmar || !matricula || !dataNascimento || !nivel) {
      await Popup.alert("Preencha todos os campos.");
      return;
    }

    if (senha !== confirmar) {
      await Popup.alert("As senhas não coincidem. Digite novamente.");
      return;
    }

    if (senha.length < 8) {
      await Popup.alert("A senha deve conter no mínimo 8 caracteres.");
      return;
    }

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Salvando...";
    }

    try {
            const response = await fetch("/administradores", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome,
          email,
          senha,
          matricula,
          data_nascimento: dataNascimento,
          nivel,
        }),
      });

      const resultado = await response.json();

      if (response.ok && resultado.success) {
        const perfilAtual = localStorage.getItem("tipoUsuario");
        const destino = perfilAtual === "admin" ? "administrador.html" : "organizador.html";
        await Popup.success(resultado.message, {
          titulo: "Administrador cadastrado!",
          okText: "Voltar ao Painel",
          redirectTo: destino,
        });
      } else {
        await Popup.error(resultado.message || "Não foi possível cadastrar o administrador.");
      }
    } catch (error) {
      console.error("Erro na requisição:", error);
      await Popup.alert("Erro de comunicação com o servidor.", { titulo: "Erro" });
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = textoOriginal;
      }
    }
  });
});
