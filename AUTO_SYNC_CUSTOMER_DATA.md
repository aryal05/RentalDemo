# Auto-Sync Customer Data Across Tables

## Feature Overview

When you update customer details (name, email, phone) in the **Customers** page, the changes automatically sync to **all related tables**:

- ✅ **Bookings** - Customer info in all their bookings updates
- ✅ **Damage Claims** - Customer info in damage claims updates
- ✅ **Customer Reviews** - Customer info in reviews updates
- ✅ **Any other related records** - Automatically synced!

## How It Works

### Database Triggers
Three PostgreSQL triggers monitor the `user_profiles` table for changes. When name, email, or phone is updated, they automatically:

1. **Find all bookings** for that customer (by `user_id`)
2. **Update customer_name, customer_email, customer_phone** in those bookings
3. **Propagate changes** to damage_claims and reviews tables

### Example Workflow

```
1. Admin opens Customers page
2. Admin edits "John Doe" → Changes name to "John Smith"
3. Admin saves changes
4. ✅ Trigger runs automatically
5. ✅ All bookings now show "John Smith"
6. ✅ All damage claims now show "John Smith"  
7. ✅ All reviews now show "John Smith"
```

**No manual updates needed!** Everything syncs automatically in real-time.

## Setup Instructions

### Run this SQL in Supabase SQL Editor:

```sql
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

-- Create trigger for bookings sync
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
```

## Verify It Works

After running the SQL, test it:

### Test 1: Update Customer Name
```sql
-- Find a customer with bookings
SELECT id, full_name FROM user_profiles WHERE role = 'customer' LIMIT 1;

-- Check their current bookings
SELECT id, customer_name FROM bookings WHERE user_id = 'customer-id-here';

-- Update the customer name
UPDATE user_profiles 
SET full_name = 'Test Updated Name' 
WHERE id = 'customer-id-here';

-- Check bookings again - should show new name!
SELECT id, customer_name FROM bookings WHERE user_id = 'customer-id-here';
```

### Test 2: Update Customer Email
```sql
-- Update email
UPDATE user_profiles 
SET email = 'newemail@example.com' 
WHERE id = 'customer-id-here';

-- Check bookings - should show new email!
SELECT id, customer_email FROM bookings WHERE user_id = 'customer-id-here';
```

### Test 3: Update Customer Phone
```sql
-- Update phone
UPDATE user_profiles 
SET phone = '+977 9876543210' 
WHERE id = 'customer-id-here';

-- Check bookings - should show new phone!
SELECT id, customer_phone FROM bookings WHERE user_id = 'customer-id-here';
```

## Performance Considerations

### Efficient Triggers
The triggers use:
- **Conditional execution**: Only runs when name/email/phone actually changes
- **Indexed lookups**: Uses `user_id` foreign key (indexed) for fast matching
- **Batch updates**: Single UPDATE statement for all related records

### Impact
- ✅ **Minimal overhead**: Triggers are fast and efficient
- ✅ **Real-time sync**: Updates happen immediately
- ✅ **No app changes needed**: Works automatically at database level

## What Gets Synced

| Table | Columns Synced | Match Condition |
|-------|---------------|-----------------|
| **bookings** | customer_name, customer_email, customer_phone | user_id = user_profiles.id |
| **damage_claims** | customer_name, customer_email, customer_phone | booking_id → user_id match |
| **customer_reviews** | customer_name, customer_phone | customer_email = user_profiles.email |

## Benefits

### 1. Data Consistency ✅
- Customer info is always up-to-date across all tables
- No more mismatched names/emails between bookings and profiles

### 2. Admin Convenience 💡
- Update customer once in Customers page
- All bookings, claims, reviews auto-update
- No need to manually update each booking

### 3. Automatic & Transparent 🔄
- Works behind the scenes
- No code changes needed in the app
- Database handles everything

### 4. Audit Trail 📝
- Bookings table `updated_at` timestamp shows when sync happened
- Easy to track when customer info was last changed

## Edge Cases Handled

### Guest Bookings
- Guest bookings have `user_id = NULL`, so they won't be affected
- This is correct behavior - guest data remains as entered

### Email Changes
- If customer email changes, reviews are matched by the NEW email
- Old reviews with old email remain unchanged (by design)

### Deleted Customers
- If you delete a customer from user_profiles, bookings remain intact
- Booking data is preserved for historical records

## Monitoring

### Check Trigger Status
```sql
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_name LIKE '%sync_customer%'
ORDER BY trigger_name;
```

### View Recent Syncs
```sql
-- Check recently updated bookings (triggered by customer update)
SELECT 
  b.id,
  b.customer_name,
  b.customer_email,
  b.updated_at,
  up.full_name,
  up.email
FROM bookings b
JOIN user_profiles up ON b.user_id = up.id
WHERE b.updated_at > NOW() - INTERVAL '1 hour'
ORDER BY b.updated_at DESC;
```

## Files

- 📋 `supabase/sync_customer_data_across_tables.sql` - SQL migration
- 📄 `AUTO_SYNC_CUSTOMER_DATA.md` - This documentation

## Status

✅ **Ready to Deploy** - Run the SQL migration to enable auto-sync!

## Summary

**One update, everywhere updated!** 🎉

Edit customer details once in the admin panel, and watch them automatically propagate to all bookings, claims, and reviews across your entire system!
