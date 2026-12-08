// upload.js - multer em memória (o destino final é decidido por cloudinary.js)
const multer = require("multer");

const LIMITE_MB = Number(process.env.UPLOAD_MAX_MB) || 2;
const limiteUploadMB = () => LIMITE_MB;

const extensoes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

// memoryStorage mantém o arquivo em req.file.buffer, permitindo enviar
// diretamente para o Cloudinary ou gravar em disco como fallback.
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: LIMITE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (extensoes[file.mimetype]) return cb(null, true);
    const erro = new Error("Use uma imagem JPG, PNG, WEBP ou GIF.");
    erro.code = "FORMATO_IMAGEM_INVALIDO";
    return cb(erro);
  },
});

module.exports = { upload, limiteUploadMB, LIMITE_MB, extensoes };
