// web/backend/utils/erros.js
// Erro padronizado: carrega status HTTP, código legível por máquina e uma
// mensagem segura para o usuário final (nunca detalhes internos do banco).

class ErroApp extends Error {
  /**
   * @param {number} status  código HTTP
   * @param {string} mensagem mensagem amigável exibida no frontend
   * @param {string} codigo   identificador estável, ex.: "DB_TIMEOUT"
   * @param {object} [opcoes] { cause, detalhes }
   */
  constructor(status, mensagem, codigo = "ERRO_INTERNO", opcoes = {}) {
    super(mensagem);
    this.name = "ErroApp";
    this.status = status;
    this.codigo = codigo;
    this.expor = true; // mensagem pode ir para o cliente
    if (opcoes.cause) this.cause = opcoes.cause;
    if (opcoes.detalhes) this.detalhes = opcoes.detalhes;
  }
}

const erros = {
  requisicaoInvalida: (mensagem, codigo = "REQUISICAO_INVALIDA", detalhes) =>
    new ErroApp(400, mensagem, codigo, { detalhes }),

  naoAutenticado: (mensagem = "Você precisa estar logado para realizar esta ação.") =>
    new ErroApp(401, mensagem, "NAO_AUTENTICADO"),

  semPermissao: (mensagem = "Acesso permitido apenas para organizadores.") =>
    new ErroApp(403, mensagem, "SEM_PERMISSAO"),

  naoEncontrado: (mensagem = "Recurso não encontrado.") =>
    new ErroApp(404, mensagem, "NAO_ENCONTRADO"),

  conflito: (mensagem, codigo = "CONFLITO") => new ErroApp(409, mensagem, codigo),

  imagemInvalida: (mensagem = "Formato de imagem inválido.") =>
    new ErroApp(400, mensagem, "FORMATO_IMAGEM_INVALIDO"),

  arquivoGrande: (mensagem) => new ErroApp(413, mensagem, "ARQUIVO_GRANDE"),

  interno: (mensagem = "Erro interno no servidor.", cause) =>
    new ErroApp(500, mensagem, "ERRO_INTERNO", { cause }),

  bancoIndisponivel: (cause) =>
    new ErroApp(503, "Serviço temporariamente indisponível. Tente novamente em instantes.", "BANCO_INDISPONIVEL", { cause }),

  tempoEsgotado: (cause) =>
    new ErroApp(504, "A operação demorou mais que o esperado. Tente novamente.", "TEMPO_ESGOTADO", { cause }),
};

module.exports = { ErroApp, erros };
