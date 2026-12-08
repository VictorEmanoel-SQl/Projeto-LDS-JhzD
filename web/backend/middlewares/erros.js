// web/backend/middlewares/erros.js
// Item 3 do relatório (seção 4.4.e): tratamento padronizado de erro.
// Toda resposta de erro sai no mesmo formato:
//   { success: false, message: "...", codigo: "DB_TIMEOUT", requestId: "a1b2c3" }

const multer = require("multer");
const { ErroApp } = require("../utils/erros");
const { limiteUploadMB } = require("../upload");

function ehErroMulter(erro) {
  return (
    erro instanceof multer.MulterError ||
    (erro && typeof erro.code === "string" && erro.code.startsWith("LIMIT_"))
  );
}

function mapearMulter(erro) {
  switch (erro.code) {
    case "LIMIT_FILE_SIZE":
      return new ErroApp(
        413,
        `A imagem deve ter no máximo ${limiteUploadMB()} MB.`,
        "ARQUIVO_GRANDE",
      );
    case "LIMIT_FILE_COUNT":
    case "LIMIT_UNEXPECTED_FILE":
      return new ErroApp(400, "Envie apenas um arquivo no campo 'imagem'/'foto'.", "UPLOAD_INVALIDO");
    case "LIMIT_PART_COUNT":
    case "LIMIT_FIELD_COUNT":
    case "LIMIT_FIELD_KEY":
    case "LIMIT_FIELD_VALUE":
      return new ErroApp(400, "Requisição de upload inválida ou muito grande.", "UPLOAD_INVALIDO");
    default:
      return new ErroApp(400, "Erro no upload do arquivo.", "UPLOAD_INVALIDO");
  }
}

// Middleware final (registre DEPOIS de todas as rotas)
function tratadorDeErros(err, req, res, next) {
  if (res.headersSent) return next(err);

  let erro = err;

  if (ehErroMulter(err)) erro = mapearMulter(err);
  else if (err && err.code === "FORMATO_IMAGEM_INVALIDO") {
    erro = new ErroApp(400, err.message || "Formato de imagem inválido.", "FORMATO_IMAGEM_INVALIDO");
  }
  else if (err && err.type === "entity.too.large") {
    erro = new ErroApp(413, "O corpo da requisição é grande demais.", "CORPO_GRANDE");
  } else if (err && err.type === "entity.parse.failed") {
    erro = new ErroApp(400, "JSON inválido no corpo da requisição.", "JSON_INVALIDO");
  }

  const ehApp = erro instanceof ErroApp;
  const status = ehApp ? erro.status : 500;

  // Log detalhado só no servidor (nunca vai para o cliente)
  const nivel = status >= 500 ? "error" : "warn";
  console[nivel](
    `[erro] ${req.method} ${req.originalUrl} -> ${status} ${erro.codigo || erro.code || ""}`,
    ehApp ? "" : erro,
  );

  if (req.logRequestId) {
    res.setHeader("X-Request-Id", req.logRequestId);
  }

  return res.status(status).json({
    success: false,
    message:
      ehApp && erro.expor
        ? erro.message
        : "Não foi possível concluir a operação. Tente novamente.",
    codigo: ehApp ? erro.codigo : "ERRO_INTERNO",
    // detalhes úteis para o frontend (ex.: lista de campos faltando) — só em erros do cliente
    ...(ehApp && erro.detalhes && status < 500 ? { detalhes: erro.detalhes } : {}),
    ...(req.logRequestId ? { requestId: req.logRequestId } : {}),
  });
}

module.exports = { tratadorDeErros, mapearMulter, ehErroMulter };
