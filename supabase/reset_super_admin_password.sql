-- =====================================================================
-- Reset Super Admin Password
-- This will find the existing super_admin and reset their password
-- =====================================================================

DO $$
DECLARE
  user_id uuid;
  login_email text := 'rsselfdrive@selfcarrental.com';
  raw_password text := 'selfdrive32@#';
BEGIN
  -- Find the super_admin user
  SELECT id INTO user_id FROM public.user_profiles 
  WHERE email = login_email AND role = 'super_admin'
  LIMIT 1;
  
  IF user_id IS NULL THEN
    RAISE NOTICE 'No super_admin found with email %', login_email;
  ELSE
    -- Update password in auth.users
    UPDATE auth.users
    SET 
      encrypted_password = crypt(raw_password, gen_salt('bf')),
      email_confirmed_at = now(),
      updated_at = now()
    WHERE id = user_id;
    
    RAISE NOTICE 'Password reset for user_id: %', user_id;
    RAISE NOTICE 'Email: %', login_email;
    RAISE NOTICE 'New Password: %', raw_password;
  END IF;
END $$;

-- Verify the user
SELECT 
  up.id,
  up.email,
  up.role,
  au.email_confirmed_at,
  au.updated_at
FROM public.user_profiles up
LEFT JOIN auth.users au ON up.id = au.id
WHERE up.email = 'rsselfdrive@selfcarrental.com';
