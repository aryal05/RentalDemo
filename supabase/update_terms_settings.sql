-- Fix app_settings RLS policies and update Terms & Conditions
-- Run this in Supabase SQL Editor

-- Step 1: Drop ALL existing policies on app_settings
DO $$ 
DECLARE
    policy_name TEXT;
BEGIN
    FOR policy_name IN 
        SELECT policyname FROM pg_policies WHERE tablename = 'app_settings'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON app_settings', policy_name);
    END LOOP;
END $$;

-- Step 2: Disable and re-enable RLS
ALTER TABLE app_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Step 3: Create simple permissive policies
-- Allow everyone to read
CREATE POLICY "public_read" ON app_settings FOR SELECT USING (true);

-- Allow everyone to insert (needed for settings that don't exist yet)
CREATE POLICY "public_insert" ON app_settings FOR INSERT WITH CHECK (true);

-- Allow everyone to update
CREATE POLICY "public_update" ON app_settings FOR UPDATE USING (true) WITH CHECK (true);

-- Step 4: Delete old terms key if exists
DELETE FROM app_settings WHERE key = 'terms_and_conditions';

-- Step 5: Insert/Update all settings
INSERT INTO app_settings (key, value, type, description, updated_at) VALUES
('terms_conditions', '["Valid driving license required for self-drive rentals.","Vehicle is for personal use only. Commercial, public or rental use prohibited.","No illegal activities, off-road driving, or racing allowed.","Renter is liable for all traffic fines and violations.","Renter responsible for damages due to negligence or reckless driving.","In case of breakdown or accident, inform company immediately.","Damages not covered by insurance must be paid by renter.","In case of damage or accident, rental charges apply for repair.","If renter fails to pay dues, company may recover via security cheque.","If renter is unreachable after accident, company may use security cheque.","Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.","NPR 1,000 cleaning fee applies for excessively dirty vehicle.","Advance payment confirms booking. Cancellation charges apply.","Vehicle must be returned with same fuel level; otherwise charges apply.","Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.","Next day processing at 7:00 AM."]', 'json', 'Terms and Conditions (JSON array)', NOW()),
('company_name', 'A.S. MOBILITY PVT. LTD.', 'text', 'Company name', NOW()),
('company_tagline', 'DRIVE | RENT | TRUST', 'text', 'Company tagline', NOW()),
('company_phone', '+977 970-452-0781', 'text', 'Contact phone', NOW()),
('company_email', 'info@asselfdrive.com', 'text', 'Contact email', NOW()),
('company_address', 'Banasthali, Kathmandu, Nepal', 'text', 'Company address', NOW()),
('company_website', 'www.asselfdrive.com', 'text', 'Company website', NOW())
ON CONFLICT (key) DO UPDATE SET 
  value = EXCLUDED.value,
  updated_at = NOW();

-- Step 6: Verify
SELECT key, LEFT(value, 80) as value_preview, updated_at 
FROM app_settings 
WHERE key LIKE 'company%' OR key LIKE 'terms%'
ORDER BY key;
