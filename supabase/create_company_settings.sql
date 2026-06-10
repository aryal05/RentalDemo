-- ================================================================
-- COMPANY SETTINGS TABLE
-- Stores company info and terms & conditions that can be edited
-- ================================================================

-- Create company_settings table
CREATE TABLE IF NOT EXISTS company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL DEFAULT 'A.S. MOBILITY PVT. LTD.',
  tagline TEXT DEFAULT 'DRIVE | RENT | TRUST',
  address TEXT DEFAULT 'Banasthali, Kathmandu, Nepal',
  website TEXT DEFAULT 'www.asselfdrive.com',
  email TEXT DEFAULT 'info@asselfdrive.com',
  phone TEXT DEFAULT '+977 970-452-0781',
  terms_conditions TEXT[] DEFAULT ARRAY[
    'Valid driving license required for self-drive rentals.',
    'Vehicle is for personal use only. Commercial, public or rental use prohibited.',
    'No illegal activities, off-road driving, or racing allowed.',
    'Renter is liable for all traffic fines and violations.',
    'Renter responsible for damages due to negligence or reckless driving.',
    'In case of breakdown or accident, inform company immediately.',
    'Damages not covered by insurance must be paid by renter.',
    'In case of damage or accident, rental charges apply for repair.',
    'If renter fails to pay dues, company may recover via security cheque.',
    'If renter is unreachable after accident, company may use security cheque.',
    'Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.',
    'NPR 1,000 cleaning fee applies for excessively dirty vehicle.',
    'Advance payment confirms booking. Cancellation charges apply.',
    'Vehicle must be returned with same fuel level; otherwise charges apply.',
    'Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.',
    'Next day processing at 7:00 AM.'
  ],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default settings if not exists
INSERT INTO company_settings (id)
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- Enable RLS
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read settings
CREATE POLICY "Anyone can read company settings"
  ON company_settings FOR SELECT
  USING (true);

-- Only authenticated users can update
CREATE POLICY "Authenticated users can update company settings"
  ON company_settings FOR UPDATE
  USING (auth.role() = 'authenticated');

-- Grant permissions
GRANT SELECT ON company_settings TO anon;
GRANT SELECT, UPDATE ON company_settings TO authenticated;

-- Function to update timestamp
CREATE OR REPLACE FUNCTION update_company_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update timestamp
DROP TRIGGER IF EXISTS update_company_settings_timestamp ON company_settings;
CREATE TRIGGER update_company_settings_timestamp
  BEFORE UPDATE ON company_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_company_settings_timestamp();
