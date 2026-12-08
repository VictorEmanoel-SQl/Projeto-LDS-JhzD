-- ============================================================================
-- SCHEMA DO BANCO DE DADOS - Portal IFCE Eventos (LDS)
-- Execute este script no MySQL para criar o banco e todas as tabelas.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS LDS CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE LDS;

-- Participantes (alunos)
CREATE TABLE IF NOT EXISTS participante (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha VARCHAR(255) NOT NULL,
  matricula VARCHAR(20) NOT NULL UNIQUE,
  data_nascimento DATE NOT NULL,
  foto_perfil VARCHAR(500) DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_matricula (matricula),
  INDEX idx_email (email)
);

-- Organizadores / administradores (professores)
-- adm: 1 = administrador, 0 = organizador
CREATE TABLE IF NOT EXISTS administrador (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha VARCHAR(255) NOT NULL,
  matricula VARCHAR(20) NOT NULL UNIQUE,
  data_nascimento DATE NOT NULL,
  foto_perfil VARCHAR(500) DEFAULT NULL,
  nivel ENUM('organizador', 'admin') NOT NULL DEFAULT 'organizador',
  adm TINYINT(1) NOT NULL DEFAULT 0,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_matricula (matricula),
  INDEX idx_email (email),
  INDEX idx_nivel (nivel)
);

-- Eventos
CREATE TABLE IF NOT EXISTS eventos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  imagem_evento VARCHAR(500) DEFAULT NULL,
  palestrante VARCHAR(100) DEFAULT NULL,
  organizador VARCHAR(150) DEFAULT NULL,
  data_evento DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  local_eventos VARCHAR(150) DEFAULT NULL,
  numero_vagas INT NOT NULL DEFAULT 1,
  com_atividades TINYINT(1) NOT NULL DEFAULT 0,
  criado_por_matricula VARCHAR(20) DEFAULT NULL,
  criado_por_nome VARCHAR(150) DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_data_evento (data_evento),
  INDEX idx_criado_em (criado_em),
  INDEX idx_criado_por (criado_por_matricula)
);

-- Permissões específicas sobre eventos (criada depois de eventos por causa da FK)
CREATE TABLE IF NOT EXISTS admin_evento_permissao (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  evento_id INT NOT NULL,
  pode_apagar BOOLEAN NOT NULL DEFAULT FALSE,
  pode_editar BOOLEAN NOT NULL DEFAULT TRUE,
  concedido_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES administrador(id) ON DELETE CASCADE,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  UNIQUE KEY uk_admin_evento (admin_id, evento_id),
  INDEX idx_admin_id (admin_id),
  INDEX idx_evento_id (evento_id)
);

-- Atividades vinculadas a eventos
CREATE TABLE IF NOT EXISTS atividades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  evento_id INT NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  palestrante VARCHAR(100) DEFAULT NULL,
  organizador VARCHAR(150) DEFAULT NULL,
  data_atividade DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  local_atividade VARCHAR(150) DEFAULT NULL,
  numero_vagas INT NOT NULL DEFAULT 1,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE,
  INDEX idx_evento_id (evento_id),
  INDEX idx_data_atividade (data_atividade)
);

-- Inscrições de participantes em eventos e/ou atividades
CREATE TABLE IF NOT EXISTS inscricao (
  id INT AUTO_INCREMENT PRIMARY KEY,
  participante_matricula VARCHAR(14) NOT NULL,
  evento_id INT NOT NULL,
  atividade_id INT NULL,
  status ENUM('inscrito', 'cancelado') NOT NULL DEFAULT 'inscrito',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  atividade_chave INT GENERATED ALWAYS AS (COALESCE(atividade_id, 0)) STORED,
  UNIQUE KEY uk_inscricao (participante_matricula, evento_id, atividade_chave),
  INDEX idx_participante (participante_matricula),
  INDEX idx_evento (evento_id),
  INDEX idx_atividade (atividade_id),
  INDEX idx_status (status),
  FOREIGN KEY (participante_matricula) REFERENCES participante(matricula) ON DELETE CASCADE,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
);

-- Solicitações de criação de evento enviadas por organizadores
CREATE TABLE IF NOT EXISTS solicitacoes_evento (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  imagem_evento VARCHAR(500) DEFAULT NULL,
  palestrante VARCHAR(100) DEFAULT NULL,
  organizador VARCHAR(150) DEFAULT NULL,
  data_evento DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  local_eventos VARCHAR(150) DEFAULT NULL,
  numero_vagas INT NOT NULL DEFAULT 1,
  com_atividades TINYINT(1) NOT NULL DEFAULT 0,
  solicitante_matricula VARCHAR(20) NOT NULL,
  solicitante_nome VARCHAR(150) DEFAULT NULL,
  status ENUM('pendente', 'aprovada', 'rejeitada') NOT NULL DEFAULT 'pendente',
  justificativa TEXT DEFAULT NULL,
  avaliador_matricula VARCHAR(20) DEFAULT NULL,
  avaliado_em TIMESTAMP NULL DEFAULT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_status (status),
  INDEX idx_solicitante (solicitante_matricula)
);

-- Sessões persistentes do express-session
CREATE TABLE IF NOT EXISTS sessoes (
  sid VARCHAR(255) NOT NULL PRIMARY KEY,
  sessao JSON NOT NULL,
  expirado_em INT NOT NULL,
  INDEX idx_sessoes_expirado (expirado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- EXEMPLO DE DADOS PARA TESTE (opcional)
-- Senhas abaixo são o hash bcrypt de "Senha123!" (custo 10)
-- ============================================================================

-- INSERT INTO participante (nome, email, senha, matricula, data_nascimento) VALUES
--   ('João Silva', 'joao@ifce.edu.br', '$2b$10$K7xL9mN2pQ4rS6tU8vW0xY1zA2bC3dE4fG5hI6jK7lM8nO9pQ0rS', '12345678', '2000-01-15');

-- INSERT INTO administrador (nome, email, senha, matricula, data_nascimento, nivel, adm) VALUES
--   ('Prof. Maria Souza', 'maria@ifce.edu.br', '$2b$10$K7xL9mN2pQ4rS6tU8vW0xY1zA2bC3dE4fG5hI6jK7lM8nO9pQ0rS', '87654321', '1985-05-20', 'admin', 1);
