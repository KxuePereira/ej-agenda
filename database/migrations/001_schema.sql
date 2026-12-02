-- =====================================================================
-- EJ Serviços Gerais – Sistema de Agendamento
-- Migração 001: estrutura do banco de dados (PostgreSQL 14+)
-- Autor: Kauê Vitor Pereira Santos – Projeto de Extensão UNIP
-- =====================================================================

BEGIN;

SET TIME ZONE 'America/Sao_Paulo';

-- ---------------------------------------------------------------------
-- Tipos enumerados (status)
-- ---------------------------------------------------------------------
CREATE TYPE status_visita AS ENUM ('solicitada', 'confirmada', 'realizada', 'cancelada', 'recusada');
CREATE TYPE status_obra   AS ENUM ('orcamento', 'aprovada', 'em_andamento', 'concluida', 'cancelada');

-- ---------------------------------------------------------------------
-- Função utilitária: atualiza a coluna atualizado_em
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_set_atualizado_em() RETURNS trigger AS $$
BEGIN
  NEW.atualizado_em := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- Configuração da empresa (uma única linha)
-- ---------------------------------------------------------------------
CREATE TABLE empresa (
  id                    SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nome                  VARCHAR(120) NOT NULL,
  whatsapp              VARCHAR(20),
  email                 VARCHAR(160),
  regiao_atendimento    TEXT,
  duracao_visita_min    INTEGER NOT NULL DEFAULT 120 CHECK (duracao_visita_min BETWEEN 15 AND 480),
  intervalo_slots_min   INTEGER NOT NULL DEFAULT 60  CHECK (intervalo_slots_min BETWEEN 15 AND 240),
  antecedencia_min_horas INTEGER NOT NULL DEFAULT 12 CHECK (antecedencia_min_horas >= 0),
  atualizado_em         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_empresa_atualizado BEFORE UPDATE ON empresa
  FOR EACH ROW EXECUTE FUNCTION fn_set_atualizado_em();

-- ---------------------------------------------------------------------
-- Usuários do painel administrativo (o empreendedor)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id            SERIAL PRIMARY KEY,
  nome          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  senha_hash    VARCHAR(255) NOT NULL,          -- hash bcrypt gerado pelo back-end
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_usuarios_atualizado BEFORE UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION fn_set_atualizado_em();

-- ---------------------------------------------------------------------
-- Horários de atendimento por dia da semana (0 = domingo ... 6 = sábado)
-- ---------------------------------------------------------------------
CREATE TABLE horarios_atendimento (
  dia_semana  SMALLINT PRIMARY KEY CHECK (dia_semana BETWEEN 0 AND 6),
  hora_inicio TIME NOT NULL,
  hora_fim    TIME NOT NULL,
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  CHECK (hora_fim > hora_inicio)
);

-- ---------------------------------------------------------------------
-- Serviços oferecidos
-- ---------------------------------------------------------------------
CREATE TABLE servicos (
  id          SERIAL PRIMARY KEY,
  nome        VARCHAR(80) NOT NULL UNIQUE,
  descricao   TEXT,
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  ordem       SMALLINT NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------
-- Clientes (identificados pelo WhatsApp)
-- ---------------------------------------------------------------------
CREATE TABLE clientes (
  id            SERIAL PRIMARY KEY,
  nome          VARCHAR(120) NOT NULL,
  telefone      VARCHAR(20)  NOT NULL UNIQUE CHECK (telefone ~ '^[0-9]{10,13}$'), -- só dígitos, com DDD
  email         VARCHAR(160),
  observacoes   TEXT,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_clientes_atualizado BEFORE UPDATE ON clientes
  FOR EACH ROW EXECUTE FUNCTION fn_set_atualizado_em();

-- ---------------------------------------------------------------------
-- Endereços (um cliente pode ter vários locais de obra)
-- ---------------------------------------------------------------------
CREATE TABLE enderecos (
  id           SERIAL PRIMARY KEY,
  cliente_id   INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  cep          CHAR(8) CHECK (cep ~ '^[0-9]{8}$'),
  logradouro   VARCHAR(160) NOT NULL,
  numero       VARCHAR(10)  NOT NULL,
  complemento  VARCHAR(80),
  bairro       VARCHAR(80)  NOT NULL,
  cidade       VARCHAR(80)  NOT NULL DEFAULT 'São Paulo',
  uf           CHAR(2)      NOT NULL DEFAULT 'SP',
  zona_norte   BOOLEAN      NOT NULL DEFAULT TRUE,  -- fora da zona norte = deslocamento maior
  referencia   VARCHAR(160)
);
CREATE INDEX idx_enderecos_cliente ON enderecos(cliente_id);

-- ---------------------------------------------------------------------
-- Visitas para orçamento (o que o cliente agenda pelo site)
-- ---------------------------------------------------------------------
CREATE TABLE visitas (
  id                 SERIAL PRIMARY KEY,
  cliente_id         INTEGER NOT NULL REFERENCES clientes(id),
  endereco_id        INTEGER NOT NULL REFERENCES enderecos(id),
  servico_id         INTEGER NOT NULL REFERENCES servicos(id),
  inicio             TIMESTAMPTZ NOT NULL,
  fim                TIMESTAMPTZ NOT NULL,
  status             status_visita NOT NULL DEFAULT 'solicitada',
  descricao_cliente  TEXT,                 -- o que o cliente escreveu no site
  observacao_interna TEXT,                 -- anotações do empreendedor
  motivo_cancelamento TEXT,
  criado_em          TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fim > inicio)
);
-- Impede duas visitas ativas no mesmo horário (sobreposição de intervalos)
ALTER TABLE visitas ADD CONSTRAINT ex_visitas_sem_conflito
  EXCLUDE USING gist (tstzrange(inicio, fim, '[)') WITH &&)
  WHERE (status IN ('solicitada', 'confirmada'));
CREATE INDEX idx_visitas_inicio  ON visitas(inicio);
CREATE INDEX idx_visitas_status  ON visitas(status);
CREATE INDEX idx_visitas_cliente ON visitas(cliente_id);
CREATE TRIGGER trg_visitas_atualizado BEFORE UPDATE ON visitas
  FOR EACH ROW EXECUTE FUNCTION fn_set_atualizado_em();

-- ---------------------------------------------------------------------
-- Obras (serviços de vários dias, criados pelo empreendedor após a visita)
-- ---------------------------------------------------------------------
CREATE TABLE obras (
  id               SERIAL PRIMARY KEY,
  cliente_id       INTEGER NOT NULL REFERENCES clientes(id),
  endereco_id      INTEGER NOT NULL REFERENCES enderecos(id),
  servico_id       INTEGER NOT NULL REFERENCES servicos(id),
  visita_id        INTEGER REFERENCES visitas(id) ON DELETE SET NULL,
  titulo           VARCHAR(140) NOT NULL,
  descricao        TEXT,
  data_inicio      DATE NOT NULL,
  data_fim         DATE NOT NULL,
  bloqueia_agenda  BOOLEAN NOT NULL DEFAULT TRUE,   -- se TRUE, não aceita visitas nesses dias
  valor_orcado     NUMERIC(10,2) CHECK (valor_orcado >= 0),
  valor_recebido   NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (valor_recebido >= 0),
  status           status_obra NOT NULL DEFAULT 'orcamento',
  observacoes      TEXT,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (data_fim >= data_inicio)
);
CREATE INDEX idx_obras_periodo ON obras(data_inicio, data_fim);
CREATE INDEX idx_obras_status  ON obras(status);
CREATE TRIGGER trg_obras_atualizado BEFORE UPDATE ON obras
  FOR EACH ROW EXECUTE FUNCTION fn_set_atualizado_em();

-- ---------------------------------------------------------------------
-- Bloqueios de agenda (folgas, feriados, compromissos pessoais)
-- ---------------------------------------------------------------------
CREATE TABLE bloqueios (
  id      SERIAL PRIMARY KEY,
  inicio  TIMESTAMPTZ NOT NULL,
  fim     TIMESTAMPTZ NOT NULL,
  motivo  VARCHAR(160),
  CHECK (fim > inicio)
);
CREATE INDEX idx_bloqueios_periodo ON bloqueios(inicio, fim);

-- ---------------------------------------------------------------------
-- Histórico de mudanças de status das visitas (auditoria)
-- ---------------------------------------------------------------------
CREATE TABLE visitas_historico (
  id          SERIAL PRIMARY KEY,
  visita_id   INTEGER NOT NULL REFERENCES visitas(id) ON DELETE CASCADE,
  status_de   status_visita,
  status_para status_visita NOT NULL,
  alterado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION fn_registrar_historico_visita() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO visitas_historico (visita_id, status_de, status_para) VALUES (NEW.id, NULL, NEW.status);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO visitas_historico (visita_id, status_de, status_para) VALUES (NEW.id, OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_visitas_historico AFTER INSERT OR UPDATE OF status ON visitas
  FOR EACH ROW EXECUTE FUNCTION fn_registrar_historico_visita();

COMMIT;
