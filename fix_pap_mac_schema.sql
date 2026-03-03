-- 1. Remove colunas camelCase legadas (criadas com aspas duplas) que causam conflito em pap_mac_limits
ALTER TABLE pap_mac_limits
  DROP COLUMN IF EXISTS "municipalityId",
  DROP COLUMN IF EXISTS "limitePAP",
  DROP COLUMN IF EXISTS "limiteMAC",
  DROP COLUMN IF EXISTS "updatedAt";

-- 2. Garante que as colunas snake_case corretas existam
ALTER TABLE pap_mac_limits 
  ADD COLUMN IF NOT EXISTS municipality_id TEXT,
  ADD COLUMN IF NOT EXISTS limite_pap      NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS limite_mac      NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS competencia     TEXT,
  ADD COLUMN IF NOT EXISTS fonte           TEXT,
  ADD COLUMN IF NOT EXISTS observacoes     TEXT,
  ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ DEFAULT now();

-- 3. Recarrega cache do schema
NOTIFY pgrst, 'reload schema';
