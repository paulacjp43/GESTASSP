-- Adiciona a coluna 'portaria' às tabelas 'proposals' e 'agreements'
-- Execute este script no SQL Editor do seu Dashboard Supabase

ALTER TABLE proposals 
ADD COLUMN IF NOT EXISTS portaria TEXT;

ALTER TABLE agreements 
ADD COLUMN IF NOT EXISTS portaria TEXT;

-- Força o recarregamento do cache do PostgREST
NOTIFY pgrst, 'reload schema';
