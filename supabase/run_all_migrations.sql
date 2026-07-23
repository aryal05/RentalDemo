-- =====================================================================
-- SELF CAR RENTAL — ALL MIGRATIONS (Run this once in Supabase SQL Editor)
-- =====================================================================

-- 1. Trip Emails Tracking Column
-- "bookings" may be a view. This finds and alters the actual base table.
DO $$
DECLARE
  base_table TEXT;
BEGIN
  -- Check if bookings is a view and get the base table
  SELECT table_name INTO base_table
  FROM information_schema.view_table_usage
  WHERE view_name = 'bookings'
  AND view_schema = 'public'
  LIMIT 1;

  IF base_table IS NOT NULL THEN
    -- Alter the base table
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS trip_emails_sent JSONB DEFAULT ''{}''', base_table);
    RAISE NOTICE 'Added trip_emails_sent to base table: %', base_table;
  ELSE
    -- bookings is a regular table, alter directly
    ALTER TABLE bookings ADD COLUMN IF NOT EXISTS trip_emails_sent JSONB DEFAULT '{}';
    RAISE NOTICE 'Added trip_emails_sent to bookings table directly';
  END IF;
END $$;

-- 2. Customer Detail Columns (user_profiles table)
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_front_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_back_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS license_expiry DATE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_front_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS citizenship_back_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS document_type TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS document_number TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS document_front_url TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS document_back_url TEXT;

-- 3. Customer Documents Storage Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-documents',
  'customer-documents',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow authenticated uploads to customer-documents"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'customer-documents');

CREATE POLICY "Allow public read from customer-documents"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'customer-documents');

CREATE POLICY "Allow authenticated update in customer-documents"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'customer-documents')
WITH CHECK (bucket_id = 'customer-documents');

CREATE POLICY "Allow authenticated delete from customer-documents"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'customer-documents');
