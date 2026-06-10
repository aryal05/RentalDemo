-- Add invoice counter to app_settings
-- Run this in Supabase SQL Editor

-- Insert initial invoice counter if it doesn't exist
INSERT INTO app_settings (key, value, updated_at)
VALUES ('invoice_counter', '0', NOW())
ON CONFLICT (key) DO NOTHING;

-- Function to get next invoice number atomically
CREATE OR REPLACE FUNCTION get_next_invoice_number()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  next_number INTEGER;
BEGIN
  -- Atomically increment and return the next invoice number
  UPDATE app_settings 
  SET value = (COALESCE(value::integer, 0) + 1)::text,
      updated_at = NOW()
  WHERE key = 'invoice_counter'
  RETURNING value::integer INTO next_number;
  
  -- If no row was updated, insert one and return 1
  IF next_number IS NULL THEN
    INSERT INTO app_settings (key, value, updated_at)
    VALUES ('invoice_counter', '1', NOW())
    ON CONFLICT (key) DO UPDATE SET value = '1', updated_at = NOW()
    RETURNING value::integer INTO next_number;
  END IF;
  
  RETURN next_number;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_next_invoice_number() TO authenticated;

-- Also allow public access for invoice generation
GRANT EXECUTE ON FUNCTION get_next_invoice_number() TO anon;
