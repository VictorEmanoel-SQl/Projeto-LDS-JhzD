document.addEventListener("DOMContentLoaded", () => {
  const botao = document.querySelector("#redefinirsenha");
  if (botao) {
    botao.addEventListener("click", () => {
      window.location.href = "redefinirsenha.html";
    });
  }
});
