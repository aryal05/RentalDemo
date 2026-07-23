-- Query to find the CHECK constraint on document_type
SELECT 
  conname AS constraint_name,
  pg_get_constraintdef(c.oid) AS constraint_definition
FROM pg_constraint c
JOIN pg_namespace n ON n.oid = c.connamespace
JOIN pg_class cl ON cl.oid = c.conrelid
WHERE 
  n.nspname = 'public' 
  AND cl.relname = 'user_profiles'
  AND conname LIKE '%document_type%';

-- Show all CHECK constraints on user_profiles table
SELECT 
  conname AS constraint_name,
  pg_get_constraintdef(c.oid) AS constraint_definition
FROM pg_constraint c
JOIN pg_namespace n ON n.oid = c.connamespace
JOIN pg_class cl ON cl.oid = c.conrelid
WHERE 
  n.nspname = 'public' 
  AND cl.relname = 'user_profiles'
  AND contype = 'c';  -- c = CHECK constraint
