-- =====================================================================
-- AUTO-SYNC CUSTOMER DATA ACROSS TABLES
-- When customer details (name, email, phone) are updated in user_profiles,
-- automatically update them in bookings, damage_claims, and other tables
-- =====================================================================

-- Function to sync customer data to bookings table
CREATE OR REPLACE FUNCTION sync_customer_to_bookings()
RETURNS TRIGGER AS $$
BEGIN
  -- Update bookings where user_id matches the updated user_profile
  UPDATE bookings
  SET 
    customer_name = NEW.full_name,
    customer_email = NEW.email,
    customer_phone = NEW.phone,
    updated_at = NOW()
  WHERE user_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to sync customer data to damage_claims table
CREATE OR REPLACE FUNCTION sync_customer_to_damage_claims()
RETURNS TRIGGER AS $$
BEGIN
  -- Update damage_claims by matching through bookings
  UPDATE damage_claims dc
  SET 
    customer_name = NEW.full_name,
    customer_email = NEW.email,
    customer_phone = NEW.phone
  WHERE dc.booking_id IN (
    SELECT id FROM bookings WHERE user_id = NEW.id
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to sync customer data to customer_reviews table
CREATE OR REPLACE FUNCTION sync_customer_to_reviews()
RETURNS TRIGGER AS $$
BEGIN
  -- Update customer_reviews where email matches
  -- (customer_reviews doesn't have user_id, so we match by email)
  UPDATE customer_reviews
  SET 
    customer_name = NEW.full_name,
    customer_phone = NEW.phone
  WHERE customer_email = NEW.email AND NEW.email IS NOT NULL;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_sync_customer_to_bookings ON user_profiles;
DROP TRIGGER IF EXISTS trigger_sync_customer_to_damage_claims ON user_profiles;
DROP TRIGGER IF EXISTS trigger_sync_customer_to_reviews ON user_profiles;

-- Create trigger for bookings sync (runs AFTER UPDATE)
CREATE TRIGGER trigger_sync_customer_to_bookings
  AFTER UPDATE OF full_name, email, phone ON user_profiles
  FOR EACH ROW
  WHEN (
    OLD.full_name IS DISTINCT FROM NEW.full_name OR
    OLD.email IS DISTINCT FROM NEW.email OR
    OLD.phone IS DISTINCT FROM NEW.phone
  )
  EXECUTE FUNCTION sync_customer_to_bookings();

-- Create trigger for damage_claims sync
CREATE TRIGGER trigger_sync_customer_to_damage_claims
  AFTER UPDATE OF full_name, email, phone ON user_profiles
  FOR EACH ROW
  WHEN (
    OLD.full_name IS DISTINCT FROM NEW.full_name OR
    OLD.email IS DISTINCT FROM NEW.email OR
    OLD.phone IS DISTINCT FROM NEW.phone
  )
  EXECUTE FUNCTION sync_customer_to_damage_claims();

-- Create trigger for customer_reviews sync
CREATE TRIGGER trigger_sync_customer_to_reviews
  AFTER UPDATE OF full_name, email, phone ON user_profiles
  FOR EACH ROW
  WHEN (
    OLD.full_name IS DISTINCT FROM NEW.full_name OR
    OLD.email IS DISTINCT FROM NEW.email OR
    OLD.phone IS DISTINCT FROM NEW.phone
  )
  EXECUTE FUNCTION sync_customer_to_reviews();

-- Verify triggers were created
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_name LIKE '%sync_customer%'
ORDER BY trigger_name;

-- =====================================================================
-- WHAT THIS DOES:
-- =====================================================================
-- When you update a customer's name, email, or phone in user_profiles:
-- 1. All their bookings are automatically updated with the new info
-- 2. All their damage claims are automatically updated
-- 3. All their reviews are automatically updated (matched by email)
--
-- This ensures data consistency across the entire system!
-- =====================================================================

-- =====================================================================
-- TEST THE TRIGGER:
-- =====================================================================
-- UPDATE user_profiles 
-- SET full_name = 'John Updated', 
--     email = 'john.updated@example.com',
--     phone = '+977 9812345679'
-- WHERE id = 'some-user-id';
-- 
-- Then check:
-- SELECT customer_name, customer_email, customer_phone FROM bookings WHERE user_id = 'some-user-id';
-- =====================================================================
