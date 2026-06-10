-- =====================================================================
-- Simple Super Admin Fix — Run in Supabase SQL Editor
-- =====================================================================

-- First, check what columns exist in auth.users
SELECT column_name FROM information_schema.columns 
WHERE table_schema = 'auth' AND table_name = 'users'
ORDER BY ordinal_position;

-- Clean up any existing entries
DELETE FROM public.user_profiles WHERE email = 'rsselfdrive@selfcarrental.com';
DELETE FROM auth.identities WHERE provider_id = 'rsselfdrive@selfcarrental.com';
DELETE FROM auth.users WHERE email = 'rsselfdrive@selfcarrental.com';

-- Create the user using only the essential columns
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  role,
  aud,
  created_at,
  updated_at
) VALUES (
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'rsselfdrive@selfcarrental.com',
  crypt('selfdrive32@#', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"RS Self Drive"}'::jsonb,
  'authenticated',
  'authenticated',
  now(),
  now()
);

-- Get the user ID that was just created
DO $$
DECLARE
  uid uuid;
BEGIN
  SELECT id INTO uid FROM auth.users WHERE email = 'rsselfdrive@selfcarrental.com';
  
  -- Create identity record (required for email login)
  INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  VALUES (
    gen_random_uuid(),
    uid,
    jsonb_build_object('sub', uid::text, 'email', 'rsselfdrive@selfcarrental.com', 'email_verified', true),
    'email',
    'rsselfdrive@selfcarrental.com',
    now(), now(), now()
  );
  
  -- Create user profile
  INSERT INTO public.user_profiles (id, email, full_name, role, created_at, updated_at)
  VALUES (uid, 'rsselfdrive@selfcarrental.com', 'RS Self Drive', 'super_admin', now(), now())
  ON CONFLICT (id) DO UPDATE SET role = 'super_admin', updated_at = now();
  
  RAISE NOTICE 'Done! User ID: %', uid;
END $$;

-- Verify
SELECT au.id, au.email, au.email_confirmed_at IS NOT NULL AS confirmed,
       up.role, ai.provider
FROM auth.users au
LEFT JOIN public.user_profiles up ON au.id = up.id
LEFT JOIN auth.identities ai ON au.id = ai.user_id
WHERE au.email = 'rsselfdrive@selfcarrental.com';
