-- Add agreement_url column to user_profiles table
-- This column stores the URL of the signed agreement PDF document

ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS agreement_url TEXT;

-- Add comment to describe the column
COMMENT ON COLUMN user_profiles.agreement_url IS 'URL of the signed agreement PDF document uploaded to Supabase storage';
