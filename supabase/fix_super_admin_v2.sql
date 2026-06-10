-- =====================================================================
-- Fix Super Admin Login (v2) — Compatible with latest Supabase
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard)
-- =====================================================================

-- Step 0: Ensure pgcrypto is available (needed for crypt/gen_salt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Step 1: Clean up existing super admin entries completely
DELETE FROM public.user_profiles WHERE email = 'rsselfdrive@selfcarrental.com';
DELETE FROM auth.identities WHERE provider_id = 'rsselfdrive@selfcarrental.com';
DELETE FROM auth.users WHERE email = 'rsselfdrive@selfcarrental.com';
DELETE FROM public.user_profiles WHERE id = '00000000-0000-0000-0000-000000000001';
DELETE FROM auth.identities WHERE user_id = '00000000-0000-0000-0000-000000000001';
DELETE FROM auth.users WHERE id = '00000000-0000-0000-0000-000000000001';

-- Step 2: Recreate super admin with all required fields for latest Supabase
DO $$
DECLARE
  new_user_id uuid := '00000000-0000-0000-0000-000000000001';
  login_email text := 'rsselfdrive@selfcarrental.com';
  raw_password text := 'selfdrive32@#';
BEGIN
  -- Insert into auth.users with ALL required columns for modern Supabase
  INSERT INTO auth.users (
    id,
    instance_id,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_sent_at,
    raw_app_meta_data,
    raw_user_meta_data,
    role,
    aud,
    is_sso_user,
    created_at,
    updated_at,
    last_sign_in_at,
    is_super_admin
  ) VALUES (
    new_user_id,
    '00000000-0000-0000-0000-000000000000',
    login_email,
    crypt(raw_password, gen_salt('bf')),
    now(),                -- email_confirmed_at (confirmed immediately)
    now(),                -- confirmation_sent_at
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', 'RS Self Drive', 'role', 'super_admin'),
    'authenticated',
    'authenticated',
    false,                -- is_sso_user must be false for email login
    now(),
    now(),
    now(),
    false                 -- is_super_admin (Supabase internal, not our app role)
  );

  -- Insert into auth.identities (REQUIRED for email/password login to work)
  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    new_user_id,
    jsonb_build_object(
      'sub', new_user_id::text,
      'email', login_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    login_email,
    now(),
    now(),
    now()
  );

  -- Insert into user_profiles
  INSERT INTO public.user_profiles (id, email, full_name, role, created_at, updated_at)
  VALUES (new_user_id, login_email, 'RS Self Drive', 'super_admin', now(), now())
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    updated_at = now();

  RAISE NOTICE '✅ Super admin created successfully!';
  RAISE NOTICE '   Email: %', login_email;
  RAISE NOTICE '   Password: %', raw_password;
END $$;

-- Step 3: Verify everything looks correct
SELECT
  au.id,
  au.email,
  au.email_confirmed_at IS NOT NULL AS email_confirmed,
  au.encrypted_password IS NOT NULL AS has_password,
  up.role AS app_role,
  up.full_name,
  ai.provider,
  ai.provider_id
FROM auth.users au
LEFT JOIN public.user_profiles up ON au.id = up.id
LEFT JOIN auth.identities ai ON au.id = ai.user_id
WHERE au.email = 'rsselfdrive@selfcarrental.com';
