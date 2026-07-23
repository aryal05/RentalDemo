-- =====================================================================
-- FIX: user_profiles id constraint violation
-- Problem: The id column in user_profiles doesn't have a default value
-- and requires a valid UUID when inserting records.
-- 
-- Solution: Add a default gen_random_uuid() to the id column
-- =====================================================================

-- Add default UUID generation to user_profiles.id if not already set
ALTER TABLE public.user_profiles 
  ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- Verify the change
SELECT 
  column_name, 
  column_default, 
  is_nullable, 
  data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'user_profiles' 
  AND column_name = 'id';
