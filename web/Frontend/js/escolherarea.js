document.addEventListener("DOMContentLoaded", () => {
    const btnProximo = document.getElementById("btnProximo");
    const btnVoltar = document.getElementById("btnVoltar");

    if (btnProximo) {
        btnProximo.addEventListener("click", () => {
            // Pega o rádio que está selecionado
            const radioSelecionado = document.querySelector('input[name="tipoUsuario"]:checked');

            if (!radioSelecionado) {
                Popup.alert("Por favor, selecione um tipo de usuário antes de continuar.");
                return;
            }

            // Verifica qual valor foi escolhido e redireciona para a página correspondente
            if (radioSelecionado.value === "participante") {
                window.location.href = "cadastroPart.html"; // Altere se o nome da página for diferente
            } else if (radioSelecionado.value === "organizador") {
                window.location.href = "cadastroOrg.html"; // Altere se o nome da página for diferente
            }
        });
    }

    if (btnVoltar) {
        btnVoltar.addEventListener("click", () => {
            window.location.href = "login.html"; // Redireciona para a página inicial
        });
    }
});