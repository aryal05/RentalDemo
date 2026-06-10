-- =====================================================================
-- Fix Auth Identity for Super Admin
-- The auth.identities table is required for email login to work
-- =====================================================================

DO $$
DECLARE
  admin_user_id uuid;
  login_email text := 'rsselfdrive@selfcarrental.com';
  identity_exists boolean;
BEGIN
  -- Find the super_admin user
  SELECT id INTO admin_user_id FROM public.user_profiles 
  WHERE email = login_email AND role = 'super_admin'
  LIMIT 1;
  
  IF admin_user_id IS NULL THEN
    RAISE NOTICE 'No super_admin found with email %', login_email;
  ELSE
    -- Check if identity exists
    SELECT EXISTS(
      SELECT 1 FROM auth.identities 
      WHERE user_id = admin_user_id AND provider = 'email'
    ) INTO identity_exists;
    
    IF NOT identity_exists THEN
      -- Create the missing identity
      INSERT INTO auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        admin_user_id,
        jsonb_build_object('sub', admin_user_id::text, 'email', login_email),
        'email',
        login_email,
        now(),
        now(),
        now()
      );
      RAISE NOTICE 'Created auth.identity for user_id: %', admin_user_id;
    ELSE
      RAISE NOTICE 'Auth identity already exists for user_id: %', admin_user_id;
    END IF;
    
    -- Also ensure email is confirmed
    UPDATE auth.users
    SET email_confirmed_at = now()
    WHERE id = admin_user_id;
    
    RAISE NOTICE 'Email confirmed for user_id: %', admin_user_id;
  END IF;
END $$;

-- Verify
SELECT 
  au.id,
  au.email,
  au.email_confirmed_at,
  ai.provider,
  ai.provider_id
FROM auth.users au
LEFT JOIN auth.identities ai ON au.id = ai.user_id
WHERE au.email = 'rsselfdrive@selfcarrental.com';
