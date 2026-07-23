-- =====================================================================
-- OPTION 2: Create customer with auth credentials (Stored Procedure)
-- This function creates both an auth user and user_profile
-- Use this if customers added by admin should have login access
-- =====================================================================

CREATE OR REPLACE FUNCTION public.admin_create_customer(
  customer_email text,
  customer_full_name text,
  customer_phone text DEFAULT NULL,
  customer_gender text DEFAULT NULL,
  customer_dob date DEFAULT NULL,
  customer_address text DEFAULT NULL,
  customer_city text DEFAULT NULL,
  customer_country text DEFAULT NULL,
  customer_document_type text DEFAULT NULL,
  customer_document_number text DEFAULT NULL,
  customer_license_number text DEFAULT NULL,
  customer_license_expiry date DEFAULT NULL,
  customer_citizenship_number text DEFAULT NULL,
  customer_license_front_url text DEFAULT NULL,
  customer_citizenship_front_url text DEFAULT NULL,
  customer_citizenship_back_url text DEFAULT NULL,
  customer_verification_status text DEFAULT 'pending'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  new_user_id uuid;
  caller_role text;
  default_password text := 'TempPass123!'; -- Temporary password, user should change it
BEGIN
  -- Only admin and super_admin can create customers
  SELECT role INTO caller_role FROM public.user_profiles WHERE id = auth.uid();
  IF caller_role NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Only admins can create customers';
  END IF;

  -- Validate email
  IF customer_email IS NULL OR length(trim(customer_email)) = 0 THEN
    RAISE EXCEPTION 'Email is required';
  END IF;

  -- Check if user already exists
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = lower(trim(customer_email))) THEN
    RAISE EXCEPTION 'A user with this email already exists';
  END IF;

  -- Generate new UUID
  new_user_id := gen_random_uuid();

  -- Create auth user
  INSERT INTO auth.users (
    id, 
    email, 
    encrypted_password,
    email_confirmed_at,
    created_at,
    updated_at,
    role,
    aud
  ) VALUES (
    new_user_id,
    lower(trim(customer_email)),
    crypt(default_password, gen_salt('bf')),
    now(), -- Auto-confirm email
    now(),
    now(),
    'authenticated',
    'authenticated'
  );

  -- Create identity record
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
      'email', lower(trim(customer_email)),
      'email_verified', true
    ),
    'email',
    lower(trim(customer_email)),
    now(),
    now(),
    now()
  );

  -- Create user profile
  INSERT INTO public.user_profiles (
    id,
    email,
    full_name,
    phone,
    gender,
    date_of_birth,
    address,
    city,
    country,
    document_type,
    document_number,
    license_number,
    license_expiry,
    citizenship_number,
    license_front_url,
    citizenship_front_url,
    citizenship_back_url,
    document_front_url,
    verification_status,
    role,
    created_at,
    updated_at
  ) VALUES (
    new_user_id,
    lower(trim(customer_email)),
    trim(customer_full_name),
    customer_phone,
    customer_gender,
    customer_dob,
    customer_address,
    customer_city,
    customer_country,
    customer_document_type,
    customer_document_number,
    customer_license_number,
    customer_license_expiry,
    customer_citizenship_number,
    customer_license_front_url,
    customer_citizenship_front_url,
    customer_citizenship_back_url,
    customer_license_front_url,
    customer_verification_status,
    'customer',
    now(),
    now()
  );

  RETURN new_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_create_customer TO authenticated;

-- Usage example:
-- SELECT public.admin_create_customer(
--   customer_email := 'customer@example.com',
--   customer_full_name := 'John Doe',
--   customer_phone := '+977 9812345678',
--   customer_document_type := 'citizenship'
-- );
