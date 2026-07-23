-- =====================================================================
-- Add customer detail columns to user_profiles table
-- Supports license, citizenship, and document image storage
-- =====================================================================

-- License details
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_front_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_back_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_expiry DATE;

-- Citizenship details
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_front_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_back_url TEXT;

-- Additional personal details
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS address TEXT;

-- Comments for documentation
COMMENT ON COLUMN user_profiles.license_number IS 'Driving license number';
COMMENT ON COLUMN user_profiles.license_front_url IS 'URL to license front image in Supabase Storage';
COMMENT ON COLUMN user_profiles.license_back_url IS 'URL to license back image in Supabase Storage';
COMMENT ON COLUMN user_profiles.license_expiry IS 'License expiry date';
COMMENT ON COLUMN user_profiles.citizenship_number IS 'Citizenship/national ID number';
COMMENT ON COLUMN user_profiles.citizenship_front_url IS 'URL to citizenship front image in Supabase Storage';
COMMENT ON COLUMN user_profiles.citizenship_back_url IS 'URL to citizenship back image in Supabase Storage';
COMMENT ON COLUMN user_profiles.date_of_birth IS 'Customer date of birth';
COMMENT ON COLUMN user_profiles.address IS 'Customer full address';
