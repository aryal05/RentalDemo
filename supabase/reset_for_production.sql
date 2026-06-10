-- ================================================================
-- PRODUCTION RESET SCRIPT
-- This script will:
-- 1. Delete all bookings, payments, customers (except super_admin/admin)
-- 2. Keep only 5 vehicles
-- 3. Reset Invoice counter (INV-) to start from 1
-- 4. Reset Booking code counter (VB-) to start from 1
-- ================================================================

-- WARNING: This will DELETE data! Run with caution!

-- ================================================================
-- STEP 1: Delete all bookings and related data
-- ================================================================

-- Delete inspection items first (foreign key constraint)
DELETE FROM inspection_items WHERE inspection_id IN (
  SELECT id FROM vehicle_inspections
);

-- Delete vehicle inspections
DELETE FROM vehicle_inspections;

-- Delete payments
DELETE FROM payments;

-- Delete damage claims
DELETE FROM damage_claims;

-- Delete bookings
DELETE FROM bookings;

-- Delete notifications
DELETE FROM notifications;

-- Delete vendor enquiries
DELETE FROM vendor_enquiries;

-- Delete vehicle enquiries (if table exists)
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'vehicle_enquiries') THEN
    DELETE FROM vehicle_enquiries;
  END IF;
END $$;

-- Delete audit logs (if table exists - ignore if not)
DO $$ 
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'audit_logs') THEN
    DELETE FROM audit_logs;
  END IF;
END $$;

-- ================================================================
-- STEP 2: Delete customers (keep only super_admin and admin users)
-- ================================================================

-- First, get the user IDs to keep (super_admin and admin roles)
-- Delete user_profiles for non-admin users
DELETE FROM user_profiles 
WHERE role NOT IN ('super_admin', 'admin')
  OR role IS NULL;

-- Note: To delete from auth.users, you need to do it from Supabase Dashboard
-- Go to Authentication > Users and delete manually, OR use:
-- DELETE FROM auth.users WHERE id NOT IN (SELECT user_id FROM user_profiles WHERE role IN ('super_admin', 'admin'));

-- ================================================================
-- STEP 3: Keep only 5 vehicles (delete the rest)
-- ================================================================

-- Keep only the first 5 vehicles (by created_at)
DELETE FROM vehicles 
WHERE id NOT IN (
  SELECT id FROM vehicles 
  ORDER BY created_at ASC 
  LIMIT 5
);

-- ================================================================
-- STEP 4: Reset Invoice Counter to 0 (so next invoice is INV-0001)
-- ================================================================

-- First, ensure the app_settings table exists and has the invoice_counter
INSERT INTO app_settings (key, value, updated_at)
VALUES ('invoice_counter', '0', NOW())
ON CONFLICT (key) DO UPDATE SET value = '0', updated_at = NOW();

-- ================================================================
-- STEP 5: Reset Booking Code Counter to 0 (so next booking is VB-0001)
-- ================================================================

-- Insert or update booking counter
INSERT INTO app_settings (key, value, updated_at)
VALUES ('booking_counter', '0', NOW())
ON CONFLICT (key) DO UPDATE SET value = '0', updated_at = NOW();

-- ================================================================
-- STEP 6: Create function for sequential booking codes if not exists
-- ================================================================

-- Function to get next booking number atomically
CREATE OR REPLACE FUNCTION get_next_booking_number()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  next_number INTEGER;
BEGIN
  -- Atomically increment and return the next booking number
  UPDATE app_settings 
  SET value = (COALESCE(value::integer, 0) + 1)::text,
      updated_at = NOW()
  WHERE key = 'booking_counter'
  RETURNING value::integer INTO next_number;
  
  -- If no row was updated, insert one and return 1
  IF next_number IS NULL THEN
    INSERT INTO app_settings (key, value, updated_at)
    VALUES ('booking_counter', '1', NOW())
    ON CONFLICT (key) DO UPDATE SET value = '1', updated_at = NOW()
    RETURNING value::integer INTO next_number;
  END IF;
  
  RETURN next_number;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_next_booking_number() TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_booking_number() TO anon;

-- ================================================================
-- STEP 7: Create function for sequential invoice numbers if not exists
-- ================================================================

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

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_next_invoice_number() TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_invoice_number() TO anon;

-- ================================================================
-- VERIFICATION: Check what's left
-- ================================================================

-- Check remaining vehicles
SELECT COUNT(*) as vehicle_count FROM vehicles;

-- Check remaining bookings (should be 0)
SELECT COUNT(*) as booking_count FROM bookings;

-- Check remaining user profiles
SELECT id, full_name, role FROM user_profiles;

-- Check counters
SELECT * FROM app_settings WHERE key IN ('invoice_counter', 'booking_counter');

-- ================================================================
-- DONE! Your database is now reset for production.
-- Invoice numbers will start from INV-0001
-- Booking codes will start from VB-0001
-- ================================================================
