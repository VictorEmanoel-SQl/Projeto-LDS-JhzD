require("dotenv").config();

const crypto = require("crypto");
const express = require("express");
const path = require("path");
const compression = require("compression");
const session = require("express-session");
const fs = require("fs");
const MySQLSessionStore = require("./sessoes");

const app = express();
app.disable("x-powered-by");

// Em produção, atrás de proxy reverso (Render/Railway/Nginx/Cloudflare),
// necessário para o Express reconhecer HTTPS e definir cookies Secure.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(compression());
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  req.logRequestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("X-Request-Id", req.logRequestId);
  next();
});

// 1) Sessão ANTES do express.static para proteger as páginas HTML no servidor
app.use(
  session({
    secret: process.env.SESSION_SECRET || "segredo-ifce-eventos-trocar-em-producao",
    store: new MySQLSessionStore(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 8, // 8 horas
    },
  }),
);

// Endpoint para o auth-guard validar se a sessão real do backend está ativa
app.get("/sessao", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ autenticado: false, usuario: null });
  }
  return res.json({ autenticado: true, usuario: req.session.usuario });
});

// 2) Bloqueio real no Backend das páginas restritas (impede burlar pela URL ou F12)
const REGRAS_PAGINAS = {
  "/organizador.html": ["organizador", "admin"],
  "/administrador.html": ["admin"],
  "/criareventos.html": ["organizador", "admin"],
  "/criaratividade.html": ["organizador", "admin"],
  "/editareventos.html": ["organizador", "admin"],
  "/detalhes-evento-admin.html": ["organizador", "admin"],
  "/validacao-presenca.html": ["organizador", "admin"],
  "/adicionaradm.html": ["admin"],
  "/participante.html": ["participante"],
  "/evento-atividades.html": ["participante"],
  "/detalhes-evento.html": ["participante"],
  "/alterarfoto.html": ["participante", "organizador", "admin"],
};

app.use((req, res, next) => {
  const perfisPermitidos = REGRAS_PAGINAS[req.path];
  if (!perfisPermitidos) return next();

  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

  const usuario = req.session && req.session.usuario;
  if (!usuario || !usuario.tipo) {
    return res.redirect(302, "/login.html?aviso=login_necessario");
  }

  if (!perfisPermitidos.includes(usuario.tipo)) {
    return res.redirect(302, "/login.html?aviso=acesso_negado");
  }

  return next();
});

const caminhoFrontend = path.join(__dirname, "../Frontend");
const caminhoUploads = path.join(__dirname, "../uploads");

const opcoesEstaticos = {
  etag: true,
  maxAge: "30d",
  setHeaders(res, filePath) {
    if (/\.(html|css|js)$/i.test(filePath)) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
  },
};

app.use(express.static(caminhoFrontend, opcoesEstaticos));
app.use("/uploads", express.static(caminhoUploads, opcoesEstaticos));

app.get("/", (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.sendFile(path.join(caminhoFrontend, "login.html"));
});

const fallbackFrontend = (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (req.path.startsWith("/uploads")) return next();
  const caminhoArquivo = path.join(caminhoFrontend, req.path);
  if (fs.existsSync(caminhoArquivo)) {
    return res.sendFile(caminhoArquivo);
  }
  return next();
};
app.use(fallbackFrontend);

const controller = require("./controller");
app.use("/", controller);

const { tratadorDeErros } = require("./middlewares/erros");
app.use(tratadorDeErros);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});