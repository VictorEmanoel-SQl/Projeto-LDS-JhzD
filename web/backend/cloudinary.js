// cloudinary.js - upload de imagens com fallback para disco local.
//
// Se CLOUDINARY_URL (ou CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY +
// CLOUDINARY_API_SECRET) estiver configurado, as imagens vão para a nuvem.
// Caso contrário, continuam em web/uploads/ (modo local/desenvolvimento).

require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cloudinary = require("cloudinary").v2;

const pastaLocal = path.join(__dirname, "..", "uploads");
fs.mkdirSync(pastaLocal, { recursive: true });

let ativo = false;
try {
  if (process.env.CLOUDINARY_URL) {
    cloudinary.config(process.env.CLOUDINARY_URL);
    ativo = true;
  } else if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    ativo = true;
  }
} catch (erro) {
  console.warn("[cloudinary] configuração inválida:", erro.message);
  ativo = false;
}

if (ativo) {
  console.log("[cloudinary] upload na nuvem ativado");
} else {
  console.log("[cloudinary] sem credenciais - usando upload local (web/uploads)");
}

/** Faz o upload de um arquivo do multer (memoryStorage) e devolve a URL. */
async function salvarImagem(file, pasta = "eventos") {
  if (!file || !file.buffer) {
    throw new Error("Arquivo de imagem inválido.");
  }

  if (ativo) {
    const resultado = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `portal-ifce/${pasta}`,
          resource_type: "image",
        },
        (erro, resposta) => (erro ? reject(erro) : resolve(resposta))
      );
      stream.end(file.buffer);
    });

    file._publicId = resultado.public_id;
    return resultado.secure_url;
  }

  const extensoes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  };
  const extensao = extensoes[file.mimetype] || ".img";
  const nome = `${crypto.randomUUID()}${extensao}`;
  fs.writeFileSync(path.join(pastaLocal, nome), file.buffer);
  file._arquivoLocal = path.join(pastaLocal, nome);
  return `/uploads/${nome}`;
}

/** Remove uma imagem previamente salva (nuvem ou disco). */
async function removerImagem(url, file = null) {
  try {
    if (ativo) {
      const publicId =
        (file && file._publicId) || publicIdFromUrl(url);
      if (publicId) {
        await cloudinary.uploader.destroy(publicId);
      }
      return;
    }

    const caminho =
      (file && file._arquivoLocal) ||
      (url && url.startsWith("/uploads/")
        ? path.join(pastaLocal, path.basename(url))
        : null);
    if (caminho && fs.existsSync(caminho)) {
      fs.unlinkSync(caminho);
    }
  } catch (erro) {
    console.warn("[cloudinary] falha ao remover imagem:", erro.message);
  }
}

function publicIdFromUrl(url) {
  if (!url || ativo === false) return null;
  const marcador = "/upload/";
  const indice = url.indexOf(marcador);
  if (indice === -1) return null;
  const parte = url.slice(indice + marcador.length).replace(/^v\d+\//, "");
  return parte.replace(/\.[^.]+$/, "");
}

module.exports = {
  ativo,
  salvarImagem,
  removerImagem,
  cloudinary,
  pastaLocal,
  limiteUploadMB: () => Number(process.env.UPLOAD_MAX_MB) || 2,
};
