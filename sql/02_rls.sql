-- =====================================================
-- SEATE - Row Level Security (RLS)
-- Execute APÓS o 01_schema.sql
-- O sistema usa a chave anon para todas as operações
-- (não há autenticação de usuário individual)
-- =====================================================

ALTER TABLE servidores                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE atividades                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE atribuicoes                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE registros                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE configuracao                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE comunicados                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensagem_emergente           ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensagem_emergente_vistas    ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensagens_individuais        ENABLE ROW LEVEL SECURITY;
ALTER TABLE mensagens_individuais_vistas ENABLE ROW LEVEL SECURITY;
ALTER TABLE obs_servidores               ENABLE ROW LEVEL SECURITY;
ALTER TABLE lista_visualizacao           ENABLE ROW LEVEL SECURITY;

-- Permite SELECT, INSERT, UPDATE, DELETE para a role anon
CREATE POLICY "anon_all" ON servidores                   FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON atividades                   FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON atribuicoes                  FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON registros                    FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON configuracao                 FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON comunicados                  FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON mensagem_emergente           FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON mensagem_emergente_vistas    FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON mensagens_individuais        FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON mensagens_individuais_vistas FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON obs_servidores               FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "anon_all" ON lista_visualizacao           FOR ALL TO anon USING (true) WITH CHECK (true);
