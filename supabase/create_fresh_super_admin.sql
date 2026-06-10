-- =====================================================================
-- Step 1: Force remove ALL remaining selfcarrental users from auth
-- =====================================================================

-- First see who's still there
SELECT id, email FROM auth.users WHERE email LIKE '%selfcarrental.com%';

-- Force delete their identities first, then the users
DELETE FROM auth.identities WHERE user_id IN (
  SELECT id FROM auth.users WHERE email LIKE '%selfcarrental.com%'
);

DELETE FROM auth.users WHERE email LIKE '%selfcarrental.com%';

-- Verify clean
SELECT count(*) AS remaining FROM auth.users WHERE email LIKE '%selfcarrental.com%';

-- =====================================================================
-- Step 2: Create new super admin
-- Username: rsrentals → Email: rsrentals@selfcarrental.com
-- Password: selfdrive23@#
-- =====================================================================

DO $$
DECLARE
  uid uuid := gen_random_uuid();
BEGIN
  -- Create auth user
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, role, aud,
    created_at, updated_at
  ) VALUES (
    uid,
    '00000000-0000-0000-0000-000000000000',
    'rsrentals@selfcarrental.com',
    crypt('selfdrive23@#', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"RS Rentals"}'::jsonb,
    'authenticated',
    'authenticated',
    now(),
    now()
  );

  -- Create identity (required for email login)
  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    uid,
    jsonb_build_object('sub', uid::text, 'email', 'rsrentals@selfcarrental.com', 'email_verified', true),
    'email',
    'rsrentals@selfcarrental.com',
    now(), now(), now()
  );

  -- Create user profile with super_admin role
  INSERT INTO public.user_profiles (id, email, full_name, role, created_at, updated_at)
  VALUES (uid, 'rsrentals@selfcarrental.com', 'RS Rentals', 'super_admin', now(), now());

  RAISE NOTICE '✅ Super admin created!';
  RAISE NOTICE '   User ID: %', uid;
  RAISE NOTICE '   Username: rsrentals';
  RAISE NOTICE '   Email: rsrentals@selfcarrental.com';
  RAISE NOTICE '   Password: selfdrive23@#';
END $$;

-- Verify the new user
SELECT au.id, au.email, au.email_confirmed_at IS NOT NULL AS confirmed,
       up.role, up.full_name, ai.provider
FROM auth.users au
LEFT JOIN public.user_profiles up ON au.id = up.id
LEFT JOIN auth.identities ai ON au.id = ai.user_id
WHERE au.email = 'rsrentals@selfcarrental.com';
