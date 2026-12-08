// Autenticação unificada.
// Uma única consulta SQL (UNION ALL) busca a matrícula nas duas tabelas,
// evitando duas idas ao banco e a disputa de timeouts entre elas.
// O bcrypt continua rodando em worker threads.

const db = require("../node_connectionBD");
const bcryptLento = require("../security/interpretadorlento");
const { comTimeout } = require("../utils/tempo");
const { erros } = require("../utils/erros");

const TIMEOUT_LOGIN_MS = Number(process.env.LOGIN_TIMEOUT_MS) || 4000;

// Consulta principal: tráz o tipo de origem e o nível do administrador.
const SQL_LOGIN = `
  SELECT matricula, nome, senha, foto_perfil, 'participante' AS origem, NULL AS nivel, NULL AS adm
  FROM participante
  WHERE matricula = ?
  UNION ALL
  SELECT matricula, nome, senha, foto_perfil, 'administrador' AS origem, nivel, adm
  FROM administrador
  WHERE matricula = ?
  LIMIT 2
`;

// Último fallback: banco com apenas a tabela de administrador
// (é assim que o primeiro administrador é inserido manualmente).
const SQL_LOGIN_ADMIN = `
  SELECT matricula, nome, senha, NULL AS foto_perfil,
         'administrador' AS origem, NULL AS nivel
  FROM administrador
  WHERE matricula = ?
  LIMIT 1
`;

// Fallback para bancos antigos sem as colunas foto_perfil/nivel.
const SQL_LOGIN_SIMPLES = `
  SELECT matricula, nome, senha, NULL AS foto_perfil, 'participante' AS origem, NULL AS nivel, NULL AS adm
  FROM participante
  WHERE matricula = ?
  UNION ALL
  SELECT matricula, nome, senha, NULL AS foto_perfil, 'administrador' AS origem, NULL AS nivel, NULL AS adm
  FROM administrador
  WHERE matricula = ?
  LIMIT 2
`;

/**
 * @returns {Promise<{matricula, nome, tipo, redirectTo, fotoPerfil}>}
 * @throws ErroApp 401 (credenciais), 503/504 (infraestrutura)
 */
async function autenticar(matricula, senha) {
  const matriculaNormalizada = String(matricula || "").trim();
  const senhaTexto = String(senha || "");

  let linhas;
  try {
    linhas = await comTimeout(
      db.queryAsync(SQL_LOGIN, [matriculaNormalizada, matriculaNormalizada]),
      TIMEOUT_LOGIN_MS,
      "o login"
    );
  } catch (erro) {
    console.warn(
      "[login] Consulta completa falhou, tentando consulta simplificada:",
      erro && erro.message
    );
    try {
      linhas = await comTimeout(
        db.queryAsync(SQL_LOGIN_SIMPLES, [matriculaNormalizada, matriculaNormalizada]),
        TIMEOUT_LOGIN_MS,
        "o login"
      );
    } catch (erroSimples) {
      console.warn(
        "[login] Consulta simplificada falhou, usando apenas administrador:",
        erroSimples && erroSimples.message
      );
      linhas = await comTimeout(
        db.queryAsync(SQL_LOGIN_ADMIN, [matriculaNormalizada]),
        TIMEOUT_LOGIN_MS,
        "o login"
      );
    }
  }

  const candidato = (linhas || []).find((linha) => linha && linha.senha);
  if (!candidato) throw novaCredencialInvalida();

  let senhaValida = false;
  try {
    senhaValida = await bcryptLento.comparar(senhaTexto, candidato.senha);
  } catch (erro) {
    console.error("[login] Hash inválido para", candidato.matricula, erro && erro.message);
  }
  if (!senhaValida) throw novaCredencialInvalida();

  let tipo = "participante";
  if (candidato.origem === "administrador") {
    // Flag simples: adm = 1 vai para a tela de administrador; 0 para organizador.
    // Se a coluna não existir (fallback), usa o nível gravado.
    const flag = candidato.adm;
    if (flag === 0 || flag === 1 || flag === "0" || flag === "1") {
      // Se o usuário marcou nivel='admin', vale mesmo que tenha esquecido a flag.
      tipo = Number(flag) === 1 || candidato.nivel === "admin"
        ? "admin"
        : "organizador";
    } else {
      tipo = candidato.nivel === "organizador" ? "organizador" : "admin";
    }
  }

  const redirectTo =
    tipo === "admin"
      ? "/administrador.html"
      : tipo === "organizador"
        ? "/organizador.html"
        : "/participante.html";

  return {
    matricula: candidato.matricula,
    nome: candidato.nome,
    tipo,
    redirectTo,
    fotoPerfil: candidato.foto_perfil || null,
  };
}

function novaCredencialInvalida() {
  const erro = erros.naoAutenticado("Usuário ou senha incorretos.");
  erro.codigo = "CREDENCIAIS_INVALIDAS";
  return erro;
}

/** Gera hash de senha fora da thread principal. */
async function gerarHash(senha) {
  const texto = String(senha);
  if (texto.length < 8) {
    throw erros.requisicaoInvalida("A senha deve ter pelo menos 8 caracteres.", "SENHA_CURTA");
  }
  return bcryptLento.hash(texto, 10);
}

module.exports = { autenticar, gerarHash, novaCredencialInvalida };
