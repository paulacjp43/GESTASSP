-- 1. Remove colunas camelCase legadas (criadas com aspas duplas)
ALTER TABLE alerts
  DROP COLUMN IF EXISTS "entityType",
  DROP COLUMN IF EXISTS "entityId",
  DROP COLUMN IF EXISTS "alertType",
  DROP COLUMN IF EXISTS "dueDate",
  DROP COLUMN IF EXISTS "assigneeUserId",
  DROP COLUMN IF EXISTS "municipalityId";

-- 2. Garante colunas snake_case corretas
ALTER TABLE alerts
  ADD COLUMN IF NOT EXISTS entity_type    TEXT,
  ADD COLUMN IF NOT EXISTS entity_id      TEXT,
  ADD COLUMN IF NOT EXISTS alert_type     TEXT,
  ADD COLUMN IF NOT EXISTS title          TEXT,
  ADD COLUMN IF NOT EXISTS due_date       DATE,
  ADD COLUMN IF NOT EXISTS status         TEXT,
  ADD COLUMN IF NOT EXISTS assignee_user_id TEXT,
  ADD COLUMN IF NOT EXISTS municipality_id TEXT;

-- 3. Recarrega schema cache
NOTIFY pgrst, 'reload schema';
