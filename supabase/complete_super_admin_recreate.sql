-- =====================================================================
-- Complete Super Admin Recreation
-- This deletes and recreates the super admin user completely
-- Run this in Supabase SQL Editor
-- =====================================================================

-- Step 1: Delete existing super_admin from all tables
-- Delete from user_profiles first (by email)
DELETE FROM public.user_profiles WHERE email = 'rsselfdrive@selfcarrental.com';

-- Delete from auth.identities (by provider_id)
DELETE FROM auth.identities WHERE provider_id = 'rsselfdrive@selfcarrental.com';

-- Delete from auth.users (by email)
DELETE FROM auth.users WHERE email = 'rsselfdrive@selfcarrental.com';

-- Also delete by the fixed UUID in case it exists
DELETE FROM public.user_profiles WHERE id = '00000000-0000-0000-0000-000000000001';
DELETE FROM auth.identities WHERE user_id = '00000000-0000-0000-0000-000000000001';
DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000001';

-- Step 2: Create fresh super admin user
DO $$
DECLARE
  new_user_id uuid := '00000000-0000-0000-0000-000000000001';
  login_email text := 'rsselfdrive@selfcarrental.com';
  raw_password text := 'selfdrive32@#';
BEGIN
  -- Insert into auth.users
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, role, aud, created_at, updated_at, last_sign_in_at
  ) VALUES (
    new_user_id,
    '00000000-0000-0000-0000-000000000000',
    login_email,
    crypt(raw_password, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', 'RS Self Drive', 'role', 'super_admin'),
    'authenticated',
    'authenticated',
    now(),
    now(),
    now()
  );
  
  -- Insert into auth.identities (REQUIRED for email login)
  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    new_user_id,
    jsonb_build_object('sub', new_user_id::text, 'email', login_email),
    'email',
    login_email,
    now(),
    now(),
    now()
  );
  
  -- Insert into user_profiles (use UPSERT in case record exists)
  INSERT INTO public.user_profiles (id, email, full_name, role, created_at, updated_at)
  VALUES (new_user_id, login_email, 'RS Self Drive', 'super_admin', now(), now())
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    updated_at = now();
  
  RAISE NOTICE 'Super admin created successfully!';
  RAISE NOTICE 'User ID: %', new_user_id;
  RAISE NOTICE 'Email: %', login_email;
  RAISE NOTICE 'Password: %', raw_password;
END $$;

-- Step 3: Verify the user was created
SELECT 
  au.id,
  au.email,
  au.email_confirmed_at,
  au.created_at,
  up.role,
  up.full_name,
  ai.provider
FROM auth.users au
LEFT JOIN public.user_profiles up ON au.id = up.id
LEFT JOIN auth.identities ai ON au.id = ai.user_id
WHERE au.email = 'rsselfdrive@selfcarrental.com';
