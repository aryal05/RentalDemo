-- =====================================================================
-- Create/Update Super Admin for ASSelf Drive
-- Username: rsselfdrive (login email: rsselfdrive@selfcarrental.com)
-- Password: selfdrive32@#
--
-- Run this in Supabase SQL Editor
-- =====================================================================

DO $$
DECLARE
  user_id uuid;
  login_email text := 'rsselfdrive@selfcarrental.com';
  raw_password text := 'selfdrive32@#';
BEGIN
  -- Check if user already exists in auth.users
  SELECT id INTO user_id FROM auth.users WHERE email = login_email;

  IF user_id IS NULL THEN
    -- Create new user
    user_id := gen_random_uuid();

    INSERT INTO auth.users (
      id, instance_id, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, role, aud, created_at, updated_at
    ) VALUES (
      user_id,
      '00000000-0000-0000-0000-000000000000',
      login_email,
      crypt(raw_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', 'RS Self Drive', 'role', 'super_admin'),
      'authenticated',
      'authenticated',
      now(),
      now()
    );

    -- Insert identity for email login
    INSERT INTO auth.identities (
      id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      user_id,
      jsonb_build_object('sub', user_id::text, 'email', login_email),
      'email',
      login_email,
      now(),
      now(),
      now()
    );

    RAISE NOTICE 'Created new super admin user';
  ELSE
    -- Update existing user's password
    UPDATE auth.users
    SET encrypted_password = crypt(raw_password, gen_salt('bf')),
        updated_at = now()
    WHERE id = user_id;

    RAISE NOTICE 'Updated existing super admin password';
  END IF;

  -- Upsert into user_profiles
  INSERT INTO public.user_profiles (id, email, full_name, role, created_at)
  VALUES (user_id, login_email, 'RS Self Drive', 'super_admin', now())
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role;

  RAISE NOTICE 'Super Admin ready!';
  RAISE NOTICE 'Login: rsselfdrive (email: rsselfdrive@selfcarrental.com)';
  RAISE NOTICE 'Password: selfdrive32@#';
END $$;
