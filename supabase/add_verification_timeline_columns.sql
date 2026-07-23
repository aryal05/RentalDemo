-- =====================================================================
-- Add verification timeline columns to user_profiles
-- These columns track when customers submitted verification and when
-- admin reviewed them, plus admin notes about the verification.
-- =====================================================================

-- Add verification_submitted_at column
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_submitted_at TIMESTAMP WITH TIME ZONE;

-- Add verification_reviewed_at column  
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_reviewed_at TIMESTAMP WITH TIME ZONE;

-- Add verification_notes column (already exists in some setups, but adding IF NOT EXISTS for safety)
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_notes TEXT;

-- Create an index for better query performance on verification dates
CREATE INDEX IF NOT EXISTS idx_user_profiles_verification_submitted 
  ON public.user_profiles(verification_submitted_at);

CREATE INDEX IF NOT EXISTS idx_user_profiles_verification_reviewed 
  ON public.user_profiles(verification_reviewed_at);

-- Verify the columns were added
SELECT 
  column_name, 
  data_type, 
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'user_profiles' 
  AND column_name IN ('verification_submitted_at', 'verification_reviewed_at', 'verification_notes')
ORDER BY column_name;

-- =====================================================================
-- WHAT THESE COLUMNS DO:
-- =====================================================================
-- verification_submitted_at: When the customer submitted their documents
-- verification_reviewed_at: When admin last reviewed the verification
-- verification_notes: Admin notes about the verification (approval/rejection reasons)
-- =====================================================================
