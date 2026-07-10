-- =====================================================
-- SEATE - Schema do Banco de Dados (Supabase / PostgreSQL)
-- Execute este arquivo no SQL Editor do Supabase
-- =====================================================

-- Servidores e Colaboradores
CREATE TABLE IF NOT EXISTS servidores (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    nome          TEXT        NOT NULL,
    lotacao       TEXT        NOT NULL CHECK (lotacao IN ('SEATE', 'NAHORA')),
    bloqueado     BOOLEAN     NOT NULL DEFAULT FALSE,
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT servidores_nome_unique UNIQUE (nome)
);

-- Atividades
CREATE TABLE IF NOT EXISTS atividades (
    id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    nome      TEXT        NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT atividades_nome_unique UNIQUE (nome)
);

-- Atribuições (many-to-many: servidor <-> atividade)
CREATE TABLE IF NOT EXISTS atribuicoes (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    servidor_id  UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    atividade_id UUID        NOT NULL REFERENCES atividades(id) ON DELETE CASCADE,
    criado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT atribuicoes_unique UNIQUE (servidor_id, atividade_id)
);

-- Registros diários de atividades por servidor
CREATE TABLE IF NOT EXISTS registros (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    servidor_id   UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    data          DATE        NOT NULL,
    atividades    JSONB       NOT NULL DEFAULT '{}',
    ausencia      TEXT        CHECK (ausencia IN ('Ausente', 'Folga', 'Atestado', 'Ferias')),
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT registros_servidor_data_unique UNIQUE (servidor_id, data)
);

-- Configuração do sistema (linha única)
CREATE TABLE IF NOT EXISTS configuracao (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    mes           INTEGER     NOT NULL DEFAULT 0 CHECK (mes BETWEEN 0 AND 11),
    ano           INTEGER     NOT NULL DEFAULT 2025,
    suspenso      BOOLEAN     NOT NULL DEFAULT FALSE,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Comunicados gerais para todos os servidores (máx 3)
CREATE TABLE IF NOT EXISTS comunicados (
    id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    conteudo  TEXT        NOT NULL,
    ordem     INTEGER     NOT NULL DEFAULT 0,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Mensagem emergente exibida para todos (uma por vez)
CREATE TABLE IF NOT EXISTS mensagem_emergente (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    conteudo      TEXT        NOT NULL,
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Controle de quais servidores viram a mensagem emergente
CREATE TABLE IF NOT EXISTS mensagem_emergente_vistas (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    mensagem_id UUID        NOT NULL REFERENCES mensagem_emergente(id) ON DELETE CASCADE,
    servidor_id UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    visto_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT msg_emergente_vistas_unique UNIQUE (mensagem_id, servidor_id)
);

-- Mensagens individuais por servidor (uma por servidor; substituída ao enviar nova)
CREATE TABLE IF NOT EXISTS mensagens_individuais (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    servidor_id   UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    conteudo      TEXT        NOT NULL,
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT mensagens_individuais_servidor_unique UNIQUE (servidor_id)
);

-- Controle de quais servidores viram sua mensagem individual
CREATE TABLE IF NOT EXISTS mensagens_individuais_vistas (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    mensagem_id UUID        NOT NULL REFERENCES mensagens_individuais(id) ON DELETE CASCADE,
    servidor_id UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    visto_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT msg_individual_vistas_unique UNIQUE (mensagem_id, servidor_id)
);

-- Observações dos servidores por mês/ano
CREATE TABLE IF NOT EXISTS obs_servidores (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    servidor_id   UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    mes           INTEGER     NOT NULL CHECK (mes BETWEEN 0 AND 11),
    ano           INTEGER     NOT NULL,
    observacao    TEXT        NOT NULL DEFAULT '',
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT obs_servidores_unique UNIQUE (servidor_id, mes, ano)
);

-- Lista de visualização de distribuição de atividades
CREATE TABLE IF NOT EXISTS lista_visualizacao (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    servidor_id   UUID        NOT NULL REFERENCES servidores(id) ON DELETE CASCADE,
    adicionado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT lista_visualizacao_servidor_unique UNIQUE (servidor_id)
);

-- =====================================================
-- ÍNDICES PARA PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_atribuicoes_servidor_id  ON atribuicoes(servidor_id);
CREATE INDEX IF NOT EXISTS idx_atribuicoes_atividade_id ON atribuicoes(atividade_id);
CREATE INDEX IF NOT EXISTS idx_registros_servidor_id    ON registros(servidor_id);
CREATE INDEX IF NOT EXISTS idx_registros_data           ON registros(data);
CREATE INDEX IF NOT EXISTS idx_obs_servidores_servidor  ON obs_servidores(servidor_id);

-- =====================================================
-- TRIGGER: atualiza atualizado_em automaticamente
-- =====================================================
CREATE OR REPLACE FUNCTION fn_atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_servidores_ts
    BEFORE UPDATE ON servidores
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE OR REPLACE TRIGGER trg_registros_ts
    BEFORE UPDATE ON registros
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE OR REPLACE TRIGGER trg_configuracao_ts
    BEFORE UPDATE ON configuracao
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE OR REPLACE TRIGGER trg_mensagem_emergente_ts
    BEFORE UPDATE ON mensagem_emergente
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE OR REPLACE TRIGGER trg_mensagens_individuais_ts
    BEFORE UPDATE ON mensagens_individuais
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();

CREATE OR REPLACE TRIGGER trg_obs_servidores_ts
    BEFORE UPDATE ON obs_servidores
    FOR EACH ROW EXECUTE FUNCTION fn_atualizar_timestamp();
