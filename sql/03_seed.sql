-- =====================================================
-- SEATE - Dados Iniciais
-- Execute APÓS o 02_rls.sql
-- =====================================================

-- Configuração padrão (mês e ano atuais)
INSERT INTO configuracao (mes, ano, suspenso)
VALUES (
    EXTRACT(MONTH FROM CURRENT_DATE)::INTEGER - 1,
    EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER,
    FALSE
)
ON CONFLICT DO NOTHING;

-- Atividades padrão do sistema
INSERT INTO atividades (nome) VALUES
    ('ATEND TELEFONICO'),
    ('ATEND PRESENCIAL'),
    ('ATEND POR E-MAIL'),
    ('CAD PARTES E ADV NO PJE-E-PROC'),
    ('BAIXA ARQUIVOS E-PROC'),
    ('CERT DE MILITANCIA'),
    ('CERT DE OBJETO E PE'),
    ('CERT DE AUTOR'),
    ('ANALISE PROCESSUAL'),
    ('DESARQUIVAMENTO DE PROCESSOS'),
    ('ENCAMINHAMENTO DE PROCESSOS A REPROGRAFIA'),
    ('ATEND REALIZADOS PELA LUCY'),
    ('CONSULTA PROCESSUAL'),
    ('MALOTE DIGITAL'),
    ('PROTOCOLO PETICOES'),
    ('TERMO DE COMPARECIMENTO')
ON CONFLICT (nome) DO NOTHING;

-- Servidores padrão (SEATE)
INSERT INTO servidores (nome, lotacao) VALUES
    ('Anna Flávia',         'SEATE'),
    ('Andréa',              'SEATE'),
    ('Isabelle',            'SEATE'),
    ('Ivone',               'SEATE'),
    ('Denise',              'SEATE'),
    ('Daniela',             'SEATE'),
    ('Paulo',               'SEATE'),
    ('Eduardo',             'SEATE'),
    ('Risonete',            'SEATE'),
    ('NaHora - Taguatinga', 'NAHORA'),
    ('NaHora - Ceilândia',  'NAHORA'),
    ('NaHora - Gama',       'NAHORA'),
    ('NaHora - Samambaia',  'NAHORA')
ON CONFLICT (nome) DO NOTHING;
