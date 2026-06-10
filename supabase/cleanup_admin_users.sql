-- =====================================================================
-- Remove ALL admin/super_admin users completely
-- Run this in Supabase SQL Editor, then create fresh users via Dashboard
-- =====================================================================

-- Step 1: Find all admin users
SELECT up.id, up.email, up.full_name, up.role
FROM public.user_profiles up
WHERE up.role IN ('admin', 'super_admin');

-- Step 2: Delete from user_profiles first (foreign key safe)
DELETE FROM public.user_profiles
WHERE role IN ('admin', 'super_admin');

-- Step 3: Delete from auth.identities
DELETE FROM auth.identities
WHERE user_id IN (
  SELECT id FROM auth.users
  WHERE email IN (
    'rsselfdrive@selfcarrental.com',
    'rsrentalservices@selfcarrental.com'
  )
);

-- Also delete by the hardcoded UUID used in previous scripts
DELETE FROM auth.identities
WHERE user_id = '00000000-0000-0000-0000-000000000001';

-- Step 4: Delete from auth.users
DELETE FROM auth.users
WHERE email IN (
  'rsselfdrive@selfcarrental.com',
  'rsrentalservices@selfcarrental.com'
);

DELETE FROM auth.users
WHERE id = '00000000-0000-0000-0000-000000000001';

-- Step 5: Verify everything is clean
SELECT 'auth.users remaining admins:' AS check_type, count(*) AS count
FROM auth.users WHERE email LIKE '%selfcarrental.com%'
UNION ALL
SELECT 'user_profiles remaining admins:', count(*)
FROM public.user_profiles WHERE role IN ('admin', 'super_admin')
UNION ALL
SELECT 'orphaned identities:', count(*)
FROM auth.identities WHERE provider_id LIKE '%selfcarrental.com%';
