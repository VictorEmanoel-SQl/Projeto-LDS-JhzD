// ============================================================================
// popup.js — pop-ups centralizados no meio da tela com CSS próprio embutido
// ============================================================================

const Popup = (() => {
  let overlay = null;
  let resolverAtual = null;
  let modoAtual = "alert";
  let opcoesAtuais = {};

  const ICONES = {
    success: "✓",
    error: "✕",
    alert: "!",
    confirm: "?",
  };

  const TITULOS_PADRAO = {
    success: "Sucesso!",
    error: "Erro",
    alert: "Atenção",
    confirm: "Confirmação",
  };

  const CSS_GARANTIDO = `
    .popup-overlay {
      display: none;
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      bottom: 0 !important;
      width: 100vw !important;
      height: 100vh !important;
      z-index: 999999 !important;
      background: rgba(0, 0, 0, 0.58) !important;
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      align-items: center !important;
      justify-content: center !important;
      padding: 20px !important;
      box-sizing: border-box !important;
    }
    .popup-overlay.popup-aberto {
      display: flex !important;
    }
    .popup-modal {
      position: relative !important;
      width: min(440px, 92vw) !important;
      max-height: 88vh !important;
      overflow-y: auto !important;
      background: #ffffff !important;
      border-radius: 20px !important;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4) !important;
      padding: 34px 28px 28px !important;
      text-align: center !important;
      border: 2px solid rgba(23, 107, 29, 0.22) !important;
      margin: auto !important;
      font-family: Arial, Helvetica, sans-serif !important;
      animation: popup-central-entrar 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .popup-modal.popup-clicavel {
      cursor: pointer;
    }
    @keyframes popup-central-entrar {
      from { opacity: 0; transform: scale(0.9) translateY(12px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .popup-icone {
      width: 64px !important;
      height: 64px !important;
      margin: 0 auto 16px !important;
      border-radius: 50% !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      font-size: 30px !important;
      font-weight: 700 !important;
      line-height: 1 !important;
    }
    .popup-success .popup-icone {
      background: #e6f6e8 !important;
      color: #176b1d !important;
      border: 2px solid #176b1d !important;
    }
    .popup-error .popup-icone {
      background: #fdeaea !important;
      color: #b3261e !important;
      border: 2px solid #b3261e !important;
    }
    .popup-alert .popup-icone {
      background: #fff6e0 !important;
      color: #b26a00 !important;
      border: 2px solid #e09b2d !important;
    }
    .popup-confirm .popup-icone {
      background: #e6f6e8 !important;
      color: #176b1d !important;
      border: 2px solid #176b1d !important;
    }
    .popup-modal #popup-titulo {
      margin: 0 0 10px !important;
      font-size: 22px !important;
      font-weight: 700 !important;
      color: #111111 !important;
    }
    .popup-modal .popup-mensagem {
      margin: 0 0 26px !important;
      font-size: 16px !important;
      line-height: 1.5 !important;
      color: #4a4e52 !important;
      text-align: center !important;
    }
    .popup-modal .popup-mensagem::before {
      display: none !important;
      content: none !important;
    }
    .popup-botoes {
      display: flex !important;
      gap: 12px !important;
      justify-content: center !important;
      flex-wrap: wrap !important;
    }
    .popup-btn {
      border: 0 !important;
      border-radius: 12px !important;
      padding: 12px 28px !important;
      font-size: 15px !important;
      font-weight: 700 !important;
      cursor: pointer !important;
      min-width: 135px !important;
      transition: transform 0.15s ease, background-color 0.2s ease !important;
    }
    .popup-btn-ok {
      background: #176b1d !important;
      color: #ffffff !important;
      box-shadow: 0 4px 12px rgba(23, 107, 29, 0.3) !important;
    }
    .popup-btn-ok:hover {
      background: #125218 !important;
      transform: translateY(-1px);
    }
    .popup-error .popup-btn-ok {
      background: #b3261e !important;
      box-shadow: 0 4px 12px rgba(179, 38, 30, 0.3) !important;
    }
    .popup-error .popup-btn-ok:hover {
      background: #8c1d18 !important;
    }
    .popup-btn-cancel {
      background: #e9eee9 !important;
      color: #111111 !important;
    }
    .popup-btn-cancel:hover {
      background: #d8e2d8 !important;
    }
    .popup-fechar {
      position: absolute !important;
      top: 12px !important;
      right: 14px !important;
      border: 0 !important;
      background: transparent !important;
      font-size: 26px !important;
      line-height: 1 !important;
      color: #5f6368 !important;
      cursor: pointer !important;
      padding: 2px 6px !important;
    }
    .popup-fechar:hover {
      color: #111111 !important;
    }
  `;

  function injetarEstilos() {
    if (document.getElementById("popup-estilos-garantidos")) return;
    const style = document.createElement("style");
    style.id = "popup-estilos-garantidos";
    style.textContent = CSS_GARANTIDO;
    document.head.appendChild(style);
  }

  function init() {
    injetarEstilos();
    if (overlay) return;

    overlay = document.createElement("div");
    overlay.className = "popup-overlay";
    overlay.setAttribute("role", "presentation");
    overlay.setAttribute("aria-hidden", "true");

    overlay.innerHTML = `
      <div class="popup-modal" role="dialog" aria-modal="true" aria-labelledby="popup-titulo">
        <button type="button" class="popup-fechar" aria-label="Fechar">×</button>
        <div class="popup-icone" aria-hidden="true">!</div>
        <h3 id="popup-titulo">Atenção</h3>
        <div class="popup-mensagem"></div>
        <div class="popup-botoes"></div>
      </div>
    `;

    document.body.appendChild(overlay);

    const modal = overlay.querySelector(".popup-modal");
    const btnFechar = overlay.querySelector(".popup-fechar");

    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay || ev.target === btnFechar) {
        finalizar(modoAtual === "confirm" ? false : true);
      }
    });

    modal.addEventListener("click", (ev) => {
      if (
        modoAtual !== "confirm" &&
        (opcoesAtuais.redirectTo || opcoesAtuais.clicarNoCard) &&
        !ev.target.closest("button")
      ) {
        finalizar(true);
      }
    });

    document.addEventListener("keydown", (ev) => {
      if (!overlay || !overlay.classList.contains("popup-aberto")) return;
      if (ev.key === "Escape") {
        finalizar(modoAtual === "confirm" ? false : true);
      }
    });
  }

  function finalizar(valor) {
    if (!overlay) return;
    overlay.classList.remove("popup-aberto");
    overlay.style.display = "none";
    overlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";

    const callback = resolverAtual;
    const destino = opcoesAtuais.redirectTo;
    const deveRedirecionar = destino && (modoAtual !== "confirm" || valor === true);

    resolverAtual = null;
    opcoesAtuais = {};

    setTimeout(() => {
      if (callback) callback(valor);
      if (deveRedirecionar) {
        window.location.href = destino;
      }
    }, 40);
  }

  function montarBotoes(tipo, okText, cancelText) {
    const botoes = overlay.querySelector(".popup-botoes");
    botoes.innerHTML = "";

    if (tipo === "confirm") {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "popup-btn popup-btn-cancel";
      cancel.textContent = cancelText || "Cancelar";
      cancel.addEventListener("click", () => finalizar(false));
      botoes.appendChild(cancel);
    }

    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "popup-btn popup-btn-ok";
    ok.textContent = okText || "Ok";
    ok.addEventListener("click", () => finalizar(true));
    botoes.appendChild(ok);
  }

  function mostrar(tipo, mensagem, opcoes = {}) {
    init();

    if (resolverAtual) {
      const r = resolverAtual;
      resolverAtual = null;
      r(false);
    }

    modoAtual = tipo;
    opcoesAtuais = opcoes;

    const modal = overlay.querySelector(".popup-modal");
    const elIcone = overlay.querySelector(".popup-icone");
    const elTitulo = overlay.querySelector("#popup-titulo");
    const elMsg = overlay.querySelector(".popup-mensagem");

    elIcone.textContent = ICONES[tipo] || "!";
    elTitulo.textContent = opcoes.titulo || TITULOS_PADRAO[tipo] || "Atenção";
    elMsg.textContent = mensagem;

    overlay.className = `popup-overlay popup-aberto popup-${tipo}`;
    overlay.style.display = "flex";
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    modal.classList.toggle(
      "popup-clicavel",
      Boolean(tipo !== "confirm" && (opcoes.redirectTo || opcoes.clicarNoCard))
    );

    montarBotoes(tipo, opcoes.okText, opcoes.cancelText);

    const btnOk = overlay.querySelector(".popup-btn-ok");
    if (btnOk) btnOk.focus();

    return new Promise((resolve) => {
      resolverAtual = resolve;
    });
  }

  return {
    alert(mensagem, opcoes = {}) {
      const texto = String(mensagem || "");
      const tipo = /^erro\b/i.test(texto) ? "error" : opcoes.tipo || "alert";
      return mostrar(tipo, mensagem, opcoes);
    },

    success(mensagem, opcoes = {}) {
      return mostrar("success", mensagem, opcoes);
    },

    error(mensagem, opcoes = {}) {
      return mostrar("error", mensagem, opcoes);
    },

    confirm(mensagem, opcoes = {}) {
      return mostrar("confirm", mensagem, opcoes);
    },

    close() {
      finalizar(false);
    },
  };
})();

window.Popup = Popup;