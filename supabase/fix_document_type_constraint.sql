-- =====================================================================
-- FIX: user_profiles_document_type_check constraint violation
-- Problem: The CHECK constraint on document_type doesn't allow empty strings
-- or NULL values, but the form allows users to not select a document type.
-- 
-- Solution: Drop and recreate the constraint to allow NULL values
-- =====================================================================

-- Step 1: Find and drop the existing CHECK constraint
DO $$ 
BEGIN
  -- Drop the constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_profiles_document_type_check' 
    AND conrelid = 'public.user_profiles'::regclass
  ) THEN
    ALTER TABLE public.user_profiles 
      DROP CONSTRAINT user_profiles_document_type_check;
    RAISE NOTICE 'Dropped existing user_profiles_document_type_check constraint';
  END IF;
END $$;

-- Step 2: Add a new CHECK constraint that allows NULL
-- This allows document_type to be NULL or one of the valid values
ALTER TABLE public.user_profiles 
  ADD CONSTRAINT user_profiles_document_type_check 
  CHECK (
    document_type IS NULL 
    OR document_type IN ('citizenship', 'passport', 'national_id', 'driving_license', 'voter_id', 'other')
  );

-- Step 3: Verify the constraint
SELECT 
  conname AS constraint_name,
  pg_get_constraintdef(c.oid) AS constraint_definition
FROM pg_constraint c
JOIN pg_namespace n ON n.oid = c.connamespace
JOIN pg_class cl ON cl.oid = c.conrelid
WHERE 
  n.nspname = 'public' 
  AND cl.relname = 'user_profiles'
  AND conname = 'user_profiles_document_type_check';

-- Test: This should work now
-- UPDATE user_profiles SET document_type = NULL WHERE id = 'some-uuid';
