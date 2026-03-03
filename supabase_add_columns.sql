-- 1. Remove colunas camelCase problemáticas (criadas com aspas duplas)
ALTER TABLE agreements
  DROP COLUMN IF EXISTS "dataAprovacaoProjetoSudema",
  DROP COLUMN IF EXISTS "dataPublicacaoEdital",
  DROP COLUMN IF EXISTS "empresaGanhadora",
  DROP COLUMN IF EXISTS "vigenciaContratoEmpresa",
  DROP COLUMN IF EXISTS "contratoGigov",
  DROP COLUMN IF EXISTS "situacao";

-- 2. Garante colunas snake_case corretas
ALTER TABLE agreements
  ADD COLUMN IF NOT EXISTS vigencia_convenio             TEXT,
  ADD COLUMN IF NOT EXISTS numero_convenio               TEXT,
  ADD COLUMN IF NOT EXISTS contrato_gigov                TEXT,
  ADD COLUMN IF NOT EXISTS data_assinatura               DATE,
  ADD COLUMN IF NOT EXISTS data_clausula_suspensiva      DATE,
  ADD COLUMN IF NOT EXISTS data_aprovacao_projeto_sudema DATE,
  ADD COLUMN IF NOT EXISTS data_publicacao_edital        DATE,
  ADD COLUMN IF NOT EXISTS empresa_ganhadora             TEXT,
  ADD COLUMN IF NOT EXISTS vigencia_contrato_empresa     TEXT,
  ADD COLUMN IF NOT EXISTS situacao                      TEXT,
  ADD COLUMN IF NOT EXISTS origem_recurso                TEXT;

-- 3. Recarrega schema cache
NOTIFY pgrst, 'reload schema';
