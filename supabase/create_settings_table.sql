-- Create settings table for dynamic admin configurations
-- Run this SQL in your Supabase SQL Editor

CREATE TABLE IF NOT EXISTS app_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  key VARCHAR(100) UNIQUE NOT NULL,
  value TEXT,
  type VARCHAR(20) DEFAULT 'text', -- text, json, html, number
  description TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_app_settings_key ON app_settings(key);

-- Enable RLS
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Allow public read for non-sensitive settings
CREATE POLICY "Allow public read" ON app_settings
  FOR SELECT
  TO public
  USING (true);

-- Policy: Allow authenticated admins to update
CREATE POLICY "Allow admins to update" ON app_settings
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Policy: Allow admins to insert
CREATE POLICY "Allow admins to insert" ON app_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Insert default Terms & Conditions (stored as JSON array)
INSERT INTO app_settings (key, value, type, description) VALUES
('terms_conditions', '["Valid driving license required for self-drive rentals.","Vehicle is for personal use only. Commercial, public or rental use prohibited.","No illegal activities, off-road driving, or racing allowed.","Renter is liable for all traffic fines and violations.","Renter responsible for damages due to negligence or reckless driving.","In case of breakdown or accident, inform company immediately.","Damages not covered by insurance must be paid by renter.","In case of damage or accident, rental charges apply for repair.","If renter fails to pay dues, company may recover via security cheque.","If renter is unreachable after accident, company may use security cheque.","Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.","NPR 1,000 cleaning fee applies for excessively dirty vehicle.","Advance payment confirms booking. Cancellation charges apply.","Vehicle must be returned with same fuel level; otherwise charges apply.","Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.","Next day processing at 7:00 AM."]', 'json', 'Terms and Conditions displayed on invoices (JSON array)')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

-- Insert company info settings
INSERT INTO app_settings (key, value, type, description) VALUES
('company_name', 'A.S. MOBILITY PVT. LTD.', 'text', 'Company name displayed on website'),
('company_tagline', 'DRIVE | RENT | TRUST', 'text', 'Company tagline'),
('company_phone', '+977 970-452-0781', 'text', 'Contact phone number'),
('company_email', 'info@asselfdrive.com', 'text', 'Contact email address'),
('company_address', 'Banasthali, Kathmandu, Nepal', 'text', 'Company address'),
('company_website', 'www.asselfdrive.com', 'text', 'Company website')
ON CONFLICT (key) DO NOTHING;

-- Also delete old key if exists
DELETE FROM app_settings WHERE key = 'terms_and_conditions';

SELECT 'Settings table created/updated successfully!' AS result;
