-- 1. Remove colunas camelCase legadas (criadas com aspas duplas) que causam conflito
ALTER TABLE proposals
  DROP COLUMN IF EXISTS "municipalityId",
  DROP COLUMN IF EXISTS "proposalNumber",
  DROP COLUMN IF EXISTS "ministerioSecretaria",
  DROP COLUMN IF EXISTS "valorTotal",
  DROP COLUMN IF EXISTS "valorConcedente",
  DROP COLUMN IF EXISTS "contrapartida",
  DROP COLUMN IF EXISTS "dataCadastro",
  DROP COLUMN IF EXISTS "responsavelUserId",
  DROP COLUMN IF EXISTS "vinculoOrcamentario",
  DROP COLUMN IF EXISTS "origemRecurso",
  DROP COLUMN IF EXISTS "createdAt";

-- 2. Garante que as colunas snake_case corretas existam
ALTER TABLE proposals 
  ADD COLUMN IF NOT EXISTS municipality_id          TEXT,
  ADD COLUMN IF NOT EXISTS proposal_number           TEXT,
  ADD COLUMN IF NOT EXISTS ministerio_secretaria     TEXT,
  ADD COLUMN IF NOT EXISTS valor_total               NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_concedente          NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS contrapartida             NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notas_tecnicas_assp       TEXT,
  ADD COLUMN IF NOT EXISTS documentos_url            TEXT,
  ADD COLUMN IF NOT EXISTS data_cadastro             DATE,
  ADD COLUMN IF NOT EXISTS responsavel_user_id       TEXT,
  ADD COLUMN IF NOT EXISTS vinculo_orcamentario      TEXT,
  ADD COLUMN IF NOT EXISTS origem_recurso            TEXT,
  ADD COLUMN IF NOT EXISTS portaria                  TEXT,
  ADD COLUMN IF NOT EXISTS programa                  TEXT,
  ADD COLUMN IF NOT EXISTS esfera                    TEXT,
  ADD COLUMN IF NOT EXISTS sistema                   TEXT,
  ADD COLUMN IF NOT EXISTS tipo                      TEXT,
  ADD COLUMN IF NOT EXISTS observacoes               TEXT,
  ADD COLUMN IF NOT EXISTS parlamentar               TEXT,
  ADD COLUMN IF NOT EXISTS contrato_numero           TEXT,
  ADD COLUMN IF NOT EXISTS data_clausula_suspensiva  DATE;

-- 3. Recarrega cache do schema
NOTIFY pgrst, 'reload schema';
