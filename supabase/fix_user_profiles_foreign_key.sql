-- =====================================================================
-- FIX: user_profiles_id_fkey foreign key constraint violation
-- Problem: user_profiles.id has a foreign key to auth.users.id
-- Cannot insert random UUIDs - must reference existing auth user
-- 
-- RECOMMENDED SOLUTION: Remove the foreign key constraint
-- 
-- Why? Admin-created customers are records-only (for bookings/invoices)
-- They don't need login credentials unless they sign up themselves later.
-- =====================================================================

-- Step 1: Check current foreign key constraints
SELECT 
  conname AS constraint_name,
  conrelid::regclass AS table_name,
  pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.user_profiles'::regclass
  AND contype = 'f';  -- f = foreign key

-- Step 2: Drop the foreign key constraint
-- This allows user_profiles.id to be any UUID, not just auth.users.id
ALTER TABLE public.user_profiles 
  DROP CONSTRAINT IF EXISTS user_profiles_id_fkey;

-- Step 3: Verify the constraint is removed
SELECT 
  conname AS constraint_name,
  contype AS constraint_type,
  pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.user_profiles'::regclass
  AND contype = 'f';

-- Expected result: No foreign key constraints should be listed

-- =====================================================================
-- WHAT THIS MEANS:
-- =====================================================================
-- ✅ Admin can create customer records with any UUID
-- ✅ Customers don't need auth credentials to exist in the system
-- ✅ Customers can still make bookings (by admin or as guests)
-- ✅ If a customer later signs up, they get a new auth user + profile
-- ⚠️  Same person might have multiple profiles (admin-created + self-registered)
--    This is acceptable for rental businesses - treat as separate customers
-- =====================================================================

-- Alternative: If you want customers to have login access when created by admin,
-- use the stored procedure in: create_customer_with_auth.sql
