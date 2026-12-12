-- Registro de Notas: esquema inicial
CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha_hash TEXT NOT NULL,
  senha_sal TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'usuario' CHECK (papel IN ('admin','usuario')),
  ativo INTEGER NOT NULL DEFAULT 1,
  permissoes TEXT NOT NULL DEFAULT '{}',
  trocar_senha INTEGER NOT NULL DEFAULT 0,
  falhas INTEGER NOT NULL DEFAULT 0,
  bloqueado_ate TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  criado_por INTEGER
);

CREATE TABLE sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  expira_em TEXT NOT NULL
);
CREATE INDEX sessoes_usuario ON sessoes(usuario_id);

CREATE TABLE empresas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  cnpj TEXT,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE motoristas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL COLLATE NOCASE,
  empresa_id INTEGER REFERENCES empresas(id),
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (nome, empresa_id)
);

CREATE TABLE motivos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ativo INTEGER NOT NULL DEFAULT 1
);
INSERT INTO motivos (nome) VALUES
  ('Devolução'), ('Avaria'), ('Produto vencido'), ('Pedido errado'),
  ('Recusa do cliente'), ('Falta de pagamento'), ('Troca');

CREATE TABLE registros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  empresa_id INTEGER NOT NULL REFERENCES empresas(id),
  motorista_id INTEGER REFERENCES motoristas(id),
  motorista_nome TEXT NOT NULL,
  motivo_id INTEGER REFERENCES motivos(id),
  motivo_texto TEXT NOT NULL,
  observacao TEXT,
  data TEXT NOT NULL,                 -- AAAA-MM-DD (dia em que deixou)
  numero_nota TEXT,
  serie TEXT,
  chave_acesso TEXT,
  emitente TEXT,
  data_emissao TEXT,
  leitura_status TEXT NOT NULL DEFAULT 'pendente'
    CHECK (leitura_status IN ('pendente','lendo','lida','erro','manual')),
  leitura_erro TEXT,
  leitura_em TEXT,
  criado_por INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX registros_empresa_data ON registros(empresa_id, data);
CREATE INDEX registros_data ON registros(data);
CREATE INDEX registros_nota ON registros(numero_nota);

CREATE TABLE fotos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registro_id INTEGER NOT NULL REFERENCES registros(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('nota','item')),
  mime TEXT NOT NULL DEFAULT 'image/jpeg',
  tamanho INTEGER NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX fotos_registro ON fotos(registro_id);

CREATE TABLE itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registro_id INTEGER NOT NULL REFERENCES registros(id) ON DELETE CASCADE,
  ordem INTEGER NOT NULL DEFAULT 0,
  codigo TEXT,
  descricao TEXT NOT NULL,
  quantidade REAL,
  unidade TEXT,
  valor_unitario REAL,
  valor_total REAL,
  origem TEXT NOT NULL DEFAULT 'manual' CHECK (origem IN ('nota','foto','manual'))
);
CREATE INDEX itens_registro ON itens(registro_id);

CREATE TABLE leituras_uso (
  dia TEXT PRIMARY KEY,
  total INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  acao TEXT NOT NULL,
  detalhe TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX log_data ON log(criado_em);
