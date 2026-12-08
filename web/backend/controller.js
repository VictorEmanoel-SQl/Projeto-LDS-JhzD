const express = require("express");
const router = express.Router();

const db = require("./node_connectionBD");
const { upload } = require("./upload");
const { salvarImagem, removerImagem } = require("./cloudinary");
const { exigirLogin, exigirOrganizador, exigirAdmin } = require("./auth");
const { cacheEventos } = require("./utils/cache");
const { clausulaBusca, PAGINACAO } = require("./utils/consultas");
const { autenticar, gerarHash } = require("./services/autenticacao");

// ============================================================================
function queryWithTimeout(sql, params, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Timeout na consulta ao banco de dados")),
      timeoutMs
    );
    db.query(sql, params, (err, results) => {
      clearTimeout(timer);
      if (err) return reject(err);
      resolve(results);
    });
  });
}

function enviarErro(res, status, mensagem, erro = null) {
  if (erro) console.error(mensagem, erro);
  return res.status(status).json({ success: false, message: mensagem });
}

function exigirParticipante(req, res, next) {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ success: false, message: "Você precisa estar logado." });
  }
  if (req.session.usuario.tipo !== "participante") {
    return res.status(403).json({
      success: false,
      message: "Acesso permitido apenas para participantes.",
    });
  }
  return next();
}

function flagAtividades(valor) {
  return valor === true || valor === 1 || valor === "1" || valor === "true" ? 1 : 0;
}

// ==========================
// CADASTRO DE PARTICIPANTE
// ==========================
router.post("/cadastrar-participante", async (req, res) => {
  const { nome, email, senha, matricula, data_nascimento } = req.body;
  if (!nome || !email || !senha || !matricula || !data_nascimento) {
    return res.status(400).json({ success: false, message: "Preencha todos os campos" });
  }
  try {
    const hash = await gerarHash(senha);
    db.query(
      "INSERT INTO participante (nome, email, senha, matricula, data_nascimento) VALUES (?, ?, ?, ?, ?)",
      [nome, email, hash, matricula, data_nascimento],
      (err) => {
        if (err) {
          console.error(err);
          if (err.code === "ER_DUP_ENTRY") {
            const campo = err.sqlMessage || "";
            if (campo.includes("matricula")) {
              return res.status(409).json({
                success: false,
                message: "Esta matrícula já está registada.",
              });
            }
            if (campo.includes("email")) {
              return res.status(409).json({
                success: false,
                message: "Este email já está registado.",
              });
            }
          }
          return res.status(500).json({
            success: false,
            message: "Erro na base de dados ao registar.",
          });
        }
        return res.status(201).json({
          success: true,
          message: "Cadastro de participante realizado com sucesso!",
        });
      }
    );
  } catch (error) {
    return enviarErro(res, 500, "Erro interno no servidor", error);
  }
});

// ==========================
// CADASTRO DE ORGANIZADOR
// ==========================
router.post("/cadastrar-organizador", async (req, res) => {
  const { nome, email, senha, matricula, data_nascimento } = req.body;
  if (!nome || !email || !senha || !matricula || !data_nascimento) {
    return res.status(400).json({ success: false, message: "Preencha todos os campos" });
  }
  try {
    const hash = await gerarHash(senha);
    db.query(
      `INSERT INTO administrador
        (nome, email, senha, matricula, data_nascimento, nivel, adm)
       VALUES (?, ?, ?, ?, ?, 'organizador', 0)`,
      [nome, email, hash, matricula, data_nascimento],
      (err) => {
        if (err) {
          console.error(err);
          if (err.code === "ER_DUP_ENTRY") {
            const campo = err.sqlMessage || "";
            if (campo.includes("matricula")) {
              return res.status(409).json({
                success: false,
                message: "Esta matrícula SIAPE já está registada.",
              });
            }
            if (campo.includes("email")) {
              return res.status(409).json({
                success: false,
                message: "Este email já está registado.",
              });
            }
          }
          return res.status(500).json({
            success: false,
            message: "Erro na base de dados ao registar.",
          });
        }
        return res.status(201).json({
          success: true,
          message: "Cadastro de organizador realizado com sucesso!",
        });
      }
    );
  } catch (error) {
    return enviarErro(res, 500, "Erro interno no servidor", error);
  }
});

// ==========================
// LOGIN / LOGOUT
// ==========================
router.post("/login", async (req, res) => {
  const { matricula, senha } = req.body;
  if (!matricula || !senha) {
    return res.status(400).json({ success: false, message: "Preencha todos os campos" });
  }
  try {
    const usuario = await autenticar(matricula, senha);
    req.session.usuario = {
      matricula: usuario.matricula,
      tipo: usuario.tipo,
      nome: usuario.nome,
      foto_perfil: usuario.fotoPerfil,
    };
    return res.json({
      success: true,
      tipo: usuario.tipo,
      matricula: usuario.matricula,
      redirectTo: usuario.redirectTo,
    });
  } catch (error) {
    if (error && error.expor) {
      return enviarErro(res, error.status, error.message);
    }
    return enviarErro(res, 503, "Serviço de login temporariamente indisponível", error);
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ success: false, message: "Erro ao encerrar sessão." });
    }
    res.clearCookie("connect.sid");
    return res.json({ success: true, message: "Sessão encerrada." });
  });
});

// ==========================
// FOTO DE PERFIL
// ==========================
router.post("/alterar-foto", exigirLogin, upload.single("foto"), async (req, res) => {
  const matricula = req.session.usuario.matricula;

  if (!req.file) {
    return res.status(400).json({ success: false, message: "Selecione uma imagem." });
  }
  if (!matricula) {
    await removerImagem(null, req.file);
    return res.status(400).json({
      success: false,
      message: "Usuário não identificado. Faça login novamente.",
    });
  }

  try {
    const novaFoto = await salvarImagem(req.file, "perfis");
    const tabelas = ["participante", "administrador"];
    for (const tabela of tabelas) {
      const resultado = await queryWithTimeout(
        `UPDATE ${tabela} SET foto_perfil = ? WHERE matricula = ?`,
        [novaFoto, matricula]
      );
      if (resultado.affectedRows > 0) {
        req.session.usuario.foto_perfil = novaFoto;
        return res.json({
          success: true,
          message: "Foto de perfil atualizada com sucesso!",
          foto_perfil: novaFoto,
        });
      }
    }
    await removerImagem(novaFoto, req.file);
    return res.status(404).json({ success: false, message: "Usuário não encontrado." });
  } catch (erro) {
    await removerImagem(null, req.file);
    return enviarErro(res, 500, "Erro ao atualizar foto.", erro);
  }
});

router.get("/perfil", exigirLogin, async (req, res) => {
  const { matricula, tipo } = req.session.usuario;
  const tabela = tipo === "organizador" || tipo === "admin" ? "administrador" : "participante";
  try {
    const results = await queryWithTimeout(
      `SELECT matricula, nome, email, foto_perfil FROM ${tabela} WHERE matricula = ?`,
      [matricula]
    );
    if (!results.length) {
      return res.status(404).json({ success: false, message: "Usuário não encontrado." });
    }
    const user = results[0];
    const foto = user.foto_perfil || req.session.usuario.foto_perfil || null;
    return res.json({
      success: true,
      usuario: {
        matricula: user.matricula,
        nome: user.nome,
        email: user.email,
        tipo,
        fotoPerfil: foto,
        foto_perfil: foto,
        fotoPerfilUrl: foto,
      },
    });
  } catch (error) {
    return enviarErro(res, 500, "Erro ao carregar o perfil", error);
  }
});

// ==========================
// CRIAR EVENTO
// ==========================
router.post("/eventos", exigirOrganizador, upload.single("imagem"), async (req, res) => {
  const {
    titulo,
    palestrante: palestranteBody,
    categoria,
    organizador,
    data_evento,
    hora_inicio,
    hora_fim,
    local_eventos,
    numero_vagas,
    com_atividades,
  } = req.body;

  const palestrante = palestranteBody || categoria;
  const comAtividades = flagAtividades(com_atividades);

  if (!req.file) {
    return res.status(400).json({ success: false, message: "Envie a imagem do evento." });
  }

  const campos = [
    titulo,
    palestrante,
    organizador,
    data_evento,
    hora_inicio,
    hora_fim,
    local_eventos,
    numero_vagas,
  ];
  const vagas = Number(numero_vagas);

  if (
    campos.some((valor) => !String(valor ?? "").trim()) ||
    !Number.isInteger(vagas) ||
    vagas < 1
  ) {
    await removerImagem(null, req.file);
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos e informe vagas como inteiro positivo.",
    });
  }

  try {
    const imagem_evento = await salvarImagem(req.file, "eventos");
    const usuario = req.session.usuario;

    // Organizadores enviam solicitação; administradores publicam direto.
    if (usuario.tipo !== "admin") {
      const resultado = await queryWithTimeout(
        `INSERT INTO solicitacoes_evento (
           titulo, imagem_evento, palestrante, organizador,
           data_evento, hora_inicio, hora_fim,
           local_eventos, numero_vagas, com_atividades,
           solicitante_matricula, solicitante_nome
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          titulo,
          imagem_evento,
          palestrante,
          organizador,
          data_evento,
          hora_inicio,
          hora_fim,
          local_eventos,
          vagas,
          comAtividades,
          usuario.matricula,
          usuario.nome || "",
        ]
      );
      return res.status(201).json({
        success: true,
        solicitacao: true,
        id: resultado.insertId,
        message: "Solicitação enviada ao administrador para avaliação.",
      });
    }

    const resultado = await queryWithTimeout(
      `INSERT INTO eventos (
         titulo, imagem_evento, palestrante, organizador,
         data_evento, hora_inicio, hora_fim,
         local_eventos, numero_vagas, com_atividades,
         criado_por_matricula, criado_por_nome
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        titulo,
        imagem_evento,
        palestrante,
        organizador,
        data_evento,
        hora_inicio,
        hora_fim,
        local_eventos,
        vagas,
        comAtividades,
        usuario.matricula,
        usuario.nome || "",
      ]
    );

    cacheEventos.invalidarPrefixo("eventos:");
    return res.status(201).json({
      success: true,
      message: "Evento cadastrado com sucesso!",
      id: resultado.insertId,
      imagem_evento,
      com_atividades: comAtividades,
    });
  } catch (erro) {
    await removerImagem(null, req.file);
    return enviarErro(res, 500, "Erro ao salvar o evento no banco.", erro);
  }
});

// ==========================
// DETALHES / EDIÇÃO DE EVENTO
// ==========================
router.get("/eventos/:id", exigirLogin, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      `SELECT id, titulo, imagem_evento, palestrante, organizador,
              data_evento, hora_inicio, hora_fim,
              local_eventos, numero_vagas, com_atividades,
              criado_por_matricula, criado_por_nome, criado_em
       FROM eventos WHERE id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!linhas.length) {
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }
    return res.json({ success: true, evento: linhas[0] });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao buscar o evento", erro);
  }
});

router.put("/eventos/:id", exigirOrganizador, upload.single("imagem"), async (req, res) => {
  const {
    titulo,
    palestrante: palestranteBody,
    categoria,
    organizador,
    data_evento,
    hora_inicio,
    hora_fim,
    local_eventos,
    numero_vagas,
    com_atividades,
  } = req.body;

  const palestrante = palestranteBody || categoria;
  const comAtividades = flagAtividades(com_atividades);
  const vagas = Number(numero_vagas);

  const campos = [
    titulo,
    palestrante,
    organizador,
    data_evento,
    hora_inicio,
    hora_fim,
    local_eventos,
    numero_vagas,
  ];
  if (
    campos.some((valor) => !String(valor ?? "").trim()) ||
    !Number.isInteger(vagas) ||
    vagas < 1
  ) {
    await removerImagem(null, req.file);
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos e informe vagas como inteiro positivo.",
    });
  }

  try {
    const linhas = await queryWithTimeout(
      "SELECT * FROM eventos WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    if (!linhas.length) {
      await removerImagem(null, req.file);
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }

    const evento = linhas[0];
    const usuario = req.session.usuario;
    if (
      usuario.tipo !== "admin" &&
      (!evento.criado_por_matricula || evento.criado_por_matricula !== usuario.matricula)
    ) {
      await removerImagem(null, req.file);
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para editar este evento.",
      });
    }

    let imagemFinal = evento.imagem_evento;
    if (req.file) {
      imagemFinal = await salvarImagem(req.file, "eventos");
    }

    await queryWithTimeout(
      `UPDATE eventos SET
         titulo = ?, imagem_evento = ?, palestrante = ?, organizador = ?,
         data_evento = ?, hora_inicio = ?, hora_fim = ?,
         local_eventos = ?, numero_vagas = ?, com_atividades = ?
       WHERE id = ?`,
      [
        titulo,
        imagemFinal,
        palestrante,
        organizador,
        data_evento,
        hora_inicio,
        hora_fim,
        local_eventos,
        vagas,
        comAtividades,
        req.params.id,
      ]
    );

    if (req.file && evento.imagem_evento) {
      await removerImagem(evento.imagem_evento);
    }
    if (!comAtividades) {
      await queryWithTimeout("DELETE FROM atividades WHERE evento_id = ?", [req.params.id]);
    }

    cacheEventos.invalidarPrefixo("eventos:");
    return res.json({
      success: true,
      message: "Evento atualizado com sucesso!",
      id: Number(req.params.id),
      imagem_evento: imagemFinal,
      com_atividades: comAtividades,
    });
  } catch (erro) {
    await removerImagem(null, req.file);
    return enviarErro(res, 500, "Erro ao atualizar o evento", erro);
  }
});

// ==========================
// SOLICITAÇÕES DE CRIAÇÃO
// ==========================
router.get("/solicitacoes-evento", exigirAdmin, async (req, res) => {
  try {
    const status = String(req.query.status || "pendente");
    const permitidos = ["pendente", "aprovada", "rejeitada", "todos"];
    const filtro = permitidos.includes(status) ? status : "pendente";
    const sql =
      filtro === "todos"
        ? "SELECT * FROM solicitacoes_evento ORDER BY criado_em DESC"
        : "SELECT * FROM solicitacoes_evento WHERE status = ? ORDER BY criado_em DESC";
    const linhas = await queryWithTimeout(sql, filtro === "todos" ? [] : [filtro]);
    return res.json({ success: true, solicitacoes: linhas });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao buscar solicitações", erro);
  }
});

router.post("/solicitacoes-evento/:id/aprovar", exigirAdmin, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      "SELECT * FROM solicitacoes_evento WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    if (!linhas.length) {
      return res.status(404).json({ success: false, message: "Solicitação não encontrada." });
    }
    const sol = linhas[0];
    if (sol.status !== "pendente") {
      return res.status(409).json({
        success: false,
        message: "Esta solicitação já foi avaliada.",
      });
    }

    const resultado = await queryWithTimeout(
      `INSERT INTO eventos (
         titulo, imagem_evento, palestrante, organizador,
         data_evento, hora_inicio, hora_fim,
         local_eventos, numero_vagas, com_atividades,
         criado_por_matricula, criado_por_nome
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sol.titulo,
        sol.imagem_evento,
        sol.palestrante,
        sol.organizador,
        sol.data_evento,
        sol.hora_inicio,
        sol.hora_fim,
        sol.local_eventos,
        sol.numero_vagas,
        sol.com_atividades || 0,
        sol.solicitante_matricula,
        sol.solicitante_nome || "",
      ]
    );

    await queryWithTimeout(
      `UPDATE solicitacoes_evento
       SET status = 'aprovada', avaliador_matricula = ?, avaliado_em = NOW()
       WHERE id = ?`,
      [req.session.usuario.matricula, req.params.id]
    );

    cacheEventos.invalidarPrefixo("eventos:");
    return res.status(201).json({
      success: true,
      id: resultado.insertId,
      message: "Solicitação aprovada. Evento criado com sucesso!",
    });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao aprovar a solicitação", erro);
  }
});

router.post("/solicitacoes-evento/:id/rejeitar", exigirAdmin, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      "SELECT id, status, imagem_evento FROM solicitacoes_evento WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    if (!linhas.length) {
      return res.status(404).json({ success: false, message: "Solicitação não encontrada." });
    }
    if (linhas[0].status !== "pendente") {
      return res.status(409).json({
        success: false,
        message: "Esta solicitação já foi avaliada.",
      });
    }
    await removerImagem(linhas[0].imagem_evento);
    const justificativa = String(req.body.justificativa || "").trim().slice(0, 500);
    await queryWithTimeout(
      `UPDATE solicitacoes_evento
       SET status = 'rejeitada', justificativa = ?,
           avaliador_matricula = ?, avaliado_em = NOW()
       WHERE id = ?`,
      [justificativa, req.session.usuario.matricula, req.params.id]
    );
    return res.json({ success: true, message: "Solicitação rejeitada." });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao rejeitar a solicitação", erro);
  }
});

// ==========================
// ATIVIDADES
// ==========================
router.post("/atividades", exigirOrganizador, upload.none(), async (req, res) => {
  const {
    evento_id,
    titulo,
    palestrante,
    organizador,
    data_atividade,
    hora_inicio,
    hora_fim,
    local_atividade,
    numero_vagas,
  } = req.body;

  if (
    !evento_id ||
    !titulo ||
    !palestrante ||
    !organizador ||
    !data_atividade ||
    !hora_inicio ||
    !hora_fim ||
    !local_atividade ||
    !numero_vagas
  ) {
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos da atividade.",
    });
  }

  const vagas = Number(numero_vagas);
  if (!Number.isInteger(vagas) || vagas < 1) {
    return res.status(400).json({
      success: false,
      message: "Informe um número de vagas válido.",
    });
  }

  try {
    const evento = await queryWithTimeout(
      "SELECT com_atividades FROM eventos WHERE id = ? LIMIT 1",
      [evento_id]
    );
    if (!evento.length) {
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }
    if (!evento[0].com_atividades) {
      return res.status(400).json({
        success: false,
        message: "Este evento não possui atividades internas.",
      });
    }

    const resultado = await queryWithTimeout(
      `INSERT INTO atividades (
         evento_id, titulo, palestrante, organizador,
         data_atividade, hora_inicio, hora_fim,
         local_atividade, numero_vagas
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        evento_id,
        titulo,
        palestrante,
        organizador,
        data_atividade,
        hora_inicio,
        hora_fim,
        local_atividade,
        vagas,
      ]
    );
    return res.status(201).json({
      success: true,
      message: "Atividade cadastrada com sucesso!",
      id: resultado.insertId,
    });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao salvar a atividade no banco.", erro);
  }
});

router.get("/eventos/:id/atividades", exigirLogin, async (req, res) => {
  try {
    const evento = await queryWithTimeout(
      "SELECT com_atividades FROM eventos WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    if (!evento.length) {
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }
    if (!evento[0].com_atividades) {
      return res.json({ success: true, atividades: [] });
    }
    const linhas = await queryWithTimeout(
      `SELECT id, evento_id, titulo, palestrante, organizador, data_atividade,
              hora_inicio, hora_fim, local_atividade, numero_vagas
       FROM atividades
       WHERE evento_id = ?
       ORDER BY data_atividade, hora_inicio`,
      [req.params.id]
    );
    return res.json({ success: true, atividades: linhas });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao buscar atividades", erro);
  }
});

// ==========================
// INSCRIÇÕES
// ==========================
router.post("/inscricoes", exigirParticipante, async (req, res) => {
  const { evento_id, atividade_id } = req.body;
  if (!evento_id) {
    return res.status(400).json({ success: false, message: "Informe o evento." });
  }
  const matricula = req.session.usuario.matricula;

  try {
    const evento = await queryWithTimeout(
      "SELECT id FROM eventos WHERE id = ? LIMIT 1",
      [evento_id]
    );
    if (!evento.length) {
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }

    let atividadeId = null;
    if (atividade_id) {
      const atividade = await queryWithTimeout(
        "SELECT id FROM atividades WHERE id = ? AND evento_id = ? LIMIT 1",
        [atividade_id, evento_id]
      );
      if (!atividade.length) {
        return res.status(404).json({
          success: false,
          message: "Atividade não encontrada neste evento.",
        });
      }
      atividadeId = Number(atividade_id);
    }

    await queryWithTimeout(
      `INSERT INTO inscricao
         (participante_matricula, evento_id, atividade_id, status)
       VALUES (?, ?, ?, 'inscrito')
       ON DUPLICATE KEY UPDATE status = 'inscrito'`,
      [matricula, Number(evento_id), atividadeId]
    );

    return res.status(201).json({
      success: true,
      inscrito: true,
      message: atividadeId
        ? "Inscrição na atividade realizada com sucesso!"
        : "Inscrição realizada com sucesso!",
    });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao realizar inscrição", erro);
  }
});

router.delete("/inscricoes", exigirParticipante, async (req, res) => {
  const { evento_id, atividade_id } = req.body;
  if (!evento_id) {
    return res.status(400).json({ success: false, message: "Informe o evento." });
  }
  const matricula = req.session.usuario.matricula;
  try {
    if (atividade_id) {
      await queryWithTimeout(
        `UPDATE inscricao SET status = 'cancelado'
         WHERE participante_matricula = ? AND evento_id = ? AND atividade_id = ?`,
        [matricula, Number(evento_id), Number(atividade_id)]
      );
    } else {
      await queryWithTimeout(
        `UPDATE inscricao SET status = 'cancelado'
         WHERE participante_matricula = ? AND evento_id = ? AND atividade_id IS NULL`,
        [matricula, Number(evento_id)]
      );
    }
    return res.json({ success: true, inscrito: false, message: "Inscrição cancelada com sucesso!" });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao cancelar inscrição", erro);
  }
});

router.get("/inscricoes/me", exigirParticipante, async (req, res) => {
  const matricula = req.session.usuario.matricula;
  try {
    const linhas = await queryWithTimeout(
      `SELECT evento_id, atividade_id, status, criado_em
       FROM inscricao
       WHERE participante_matricula = ? AND status = 'inscrito'
       ORDER BY criado_em DESC`,
      [matricula]
    );
    const inscricoes = linhas.map((linha) => ({
      evento_id: Number(linha.evento_id),
      atividade_id:
        linha.atividade_id === null || linha.atividade_id === undefined
          ? null
          : Number(linha.atividade_id),
      status: linha.status,
      criado_em: linha.criado_em,
    }));
    return res.json({ success: true, inscricoes });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao buscar suas inscrições", erro);
  }
});

// ==========================
// LISTAGEM DE EVENTOS
// ==========================
router.get("/eventos", async (req, res) => {
  try {
    const page = PAGINACAO.pagina(req.query.page);
    const limit = PAGINACAO.limite(12, 50)(req.query.limit);
    const offset = (page - 1) * limit;
    const busca = String(req.query.busca || "").trim().slice(0, 100);
    const meus = req.query.meus === "1";

    if (meus && !(req.session && req.session.usuario)) {
      return res.status(401).json({ success: false, message: "Faça login para ver seus eventos." });
    }

    const matriculaLogada = meus ? req.session.usuario.matricula : "";
    const cacheKey = `eventos:${page}:${limit}:${busca}:${meus ? matriculaLogada : "todos"}`;
    const cached = meus ? null : cacheEventos.get(cacheKey);
    if (cached) return res.json(cached);

    const filtro = clausulaBusca(busca, [
      "titulo",
      "palestrante",
      "organizador",
      "local_eventos",
    ]);
    const filtroMeus = meus ? " AND criado_por_matricula = ?" : "";
    const paramsBase = meus ? [...filtro.params, matriculaLogada] : [...filtro.params];

    const [totalResult, rows] = await Promise.all([
      queryWithTimeout(
        `SELECT COUNT(*) AS total FROM eventos WHERE 1=1${filtro.sql}${filtroMeus}`,
        paramsBase
      ),
      queryWithTimeout(
        `SELECT id, titulo, imagem_evento, palestrante, organizador,
                data_evento, hora_inicio, hora_fim,
                local_eventos, numero_vagas, com_atividades
         FROM eventos
         WHERE 1=1${filtro.sql}${filtroMeus}
         ORDER BY ${meus ? "criado_em DESC" : "data_evento DESC, hora_inicio DESC"}
         LIMIT ? OFFSET ?`,
        [...paramsBase, limit, offset]
      ),
    ]);

    const total = totalResult[0].total;
    const totalPages = Math.ceil(total / limit);
    const resposta = {
      success: true,
      eventos: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
    if (!meus) cacheEventos.set(cacheKey, resposta);
    return res.json(resposta);
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao buscar eventos", erro);
  }
});

// ==========================
// REDEFINIÇÃO DE SENHA
// ==========================
router.post("/reset-senha", async (req, res) => {
  const { matricula, novaSenha } = req.body;
  if (!matricula || !novaSenha) {
    return res.status(400).json({ success: false, message: "Preencha todos os campos." });
  }
  try {
    const hash = await gerarHash(novaSenha);
    for (const tabela of ["participante", "administrador"]) {
      const resultado = await queryWithTimeout(
        `UPDATE ${tabela} SET senha = ? WHERE matricula = ?`,
        [hash, matricula]
      );
      if (resultado.affectedRows > 0) {
        return res.json({ success: true, message: "Senha redefinida com sucesso!" });
      }
    }
    return res.status(404).json({
      success: false,
      message: "Matrícula não encontrada no sistema.",
    });
  } catch (erro) {
    return enviarErro(res, 500, "Erro interno no servidor", erro);
  }
});

// ==========================
// ADMINISTRADORES
// ==========================
router.get("/administradores", exigirAdmin, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      "SELECT id, nome, email, matricula, nivel, adm, criado_em FROM administrador ORDER BY adm DESC, nome ASC"
    );
    return res.json({ success: true, administradores: linhas });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao listar administradores", erro);
  }
});

router.post("/administradores", exigirAdmin, async (req, res) => {
  const { nome, email, senha, matricula, data_nascimento, nivel } = req.body;
  if (!nome || !email || !senha || !matricula || !data_nascimento) {
    return res.status(400).json({ success: false, message: "Preencha todos os campos." });
  }
  const ehAdmin = nivel === "admin";
  try {
    const hash = await gerarHash(senha);
    const resultado = await queryWithTimeout(
      `INSERT INTO administrador
         (nome, email, senha, matricula, data_nascimento, nivel, adm)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nome, email, hash, matricula, data_nascimento, ehAdmin ? "admin" : "organizador", ehAdmin ? 1 : 0]
    );
    return res.status(201).json({
      success: true,
      message: "Administrador cadastrado com sucesso!",
      id: resultado.insertId,
    });
  } catch (erro) {
    if (erro && erro.code === "ER_DUP_ENTRY") {
      const campo = erro.sqlMessage || "";
      const mensagem = campo.includes("matricula")
        ? "Esta matrícula já está cadastrada."
        : campo.includes("email")
          ? "Este email já está cadastrado."
          : "Registro duplicado.";
      return res.status(409).json({ success: false, message: mensagem });
    }
    return enviarErro(res, 500, "Erro ao cadastrar administrador", erro);
  }
});

router.patch("/administradores/:id/promover", exigirAdmin, async (req, res) => {
  try {
    const resultado = await queryWithTimeout(
      "UPDATE administrador SET nivel = 'admin', adm = 1 WHERE id = ? AND nivel = 'organizador'",
      [req.params.id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Organizador não encontrado ou já é admin.",
      });
    }
    return res.json({
      success: true,
      message: "Organizador promovido a administrador com sucesso!",
    });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao promover administrador", erro);
  }
});

// ==========================
// EXCLUSÃO DE EVENTO / ATIVIDADE
// ==========================
router.delete("/eventos/:id", exigirOrganizador, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      "SELECT id, imagem_evento, criado_por_matricula FROM eventos WHERE id = ? LIMIT 1",
      [req.params.id]
    );
    if (!linhas.length) {
      return res.status(404).json({ success: false, message: "Evento não encontrado." });
    }
    const evento = linhas[0];
    const usuario = req.session.usuario;
    if (
      usuario.tipo !== "admin" &&
      (!evento.criado_por_matricula || evento.criado_por_matricula !== usuario.matricula)
    ) {
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para cancelar este evento.",
      });
    }
    await queryWithTimeout("DELETE FROM eventos WHERE id = ?", [req.params.id]);
    await removerImagem(evento.imagem_evento);
    cacheEventos.invalidarPrefixo("eventos:");
    return res.json({ success: true, message: "Evento excluído com sucesso!" });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao excluir evento", erro);
  }
});

router.delete("/atividades/:id", exigirOrganizador, async (req, res) => {
  try {
    const linhas = await queryWithTimeout(
      `SELECT a.id, e.criado_por_matricula
       FROM atividades a JOIN eventos e ON e.id = a.evento_id
       WHERE a.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!linhas.length) {
      return res.status(404).json({ success: false, message: "Atividade não encontrada." });
    }
    const usuario = req.session.usuario;
    if (
      usuario.tipo !== "admin" &&
      (!linhas[0].criado_por_matricula ||
        linhas[0].criado_por_matricula !== usuario.matricula)
    ) {
      return res.status(403).json({
        success: false,
        message: "Você não tem permissão para cancelar esta atividade.",
      });
    }
    await queryWithTimeout("DELETE FROM atividades WHERE id = ?", [req.params.id]);
    return res.json({ success: true, message: "Atividade excluída com sucesso!" });
  } catch (erro) {
    return enviarErro(res, 500, "Erro ao excluir atividade", erro);
  }
});

module.exports = router;
