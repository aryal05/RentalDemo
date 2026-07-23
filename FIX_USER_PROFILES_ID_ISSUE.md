# Fix: User Profiles Customer Add/Edit Issues

## Problems Encountered

### 1. NULL ID Constraint Violation
**Error:** `null value in column "id" of relation "user_profiles" violates not-null constraint`

### 2. Document Type Check Constraint Violation  
**Error:** `new row for relation "user_profiles" violates check constraint "user_profiles_document_type_check"`

### 3. Foreign Key Constraint Violation ⚠️ **CRITICAL**
**Error:** `insert or update on table "user_profiles" violates foreign key constraint "user_profiles_id_fkey"`

## Root Causes

### Issue 1: Missing ID Column Value
The `user_profiles` table has an `id` column (UUID type) that:
1. Is a primary key and NOT NULL
2. Does NOT have a default value set
3. When inserting new records without providing an `id`, PostgreSQL tries to insert NULL, causing the constraint violation

### Issue 2: Document Type Check Constraint
The `document_type` column has a CHECK constraint that:
1. Restricts values to specific document types
2. Does NOT allow empty strings (`""`)
3. The form sends empty strings when no document type is selected, violating the constraint

### Issue 3: Foreign Key Constraint (The Real Problem!)
The `user_profiles.id` column has a **foreign key constraint** to `auth.users.id`:
1. You cannot insert random UUIDs into `user_profiles.id`
2. The ID must reference an existing user in the `auth.users` table
3. Admin-created customers don't have auth credentials, so random UUIDs fail

## Solutions Applied

### Solution Overview

**Two approaches are available:**

#### **Approach A: Remove Foreign Key Constraint** (RECOMMENDED ✅)
- Admin-created customers are records-only (no login access)
- Simpler implementation
- Suitable for rental businesses where admin manages customer data

#### **Approach B: Create Auth Users** (Advanced)
- Creates both auth user and profile with login credentials
- More complex, requires stored procedure
- Use if customers need immediate login access

**We recommend Approach A** for most use cases.

### 1. Database Fixes (SQL Migrations)

#### A. Fix ID Column Default Value
**File:** `supabase/fix_user_profiles_id_constraint.sql`

```sql
ALTER TABLE public.user_profiles 
  ALTER COLUMN id SET DEFAULT gen_random_uuid();
```

#### B. Fix Document Type Check Constraint
**File:** `supabase/fix_document_type_constraint.sql`

```sql
ALTER TABLE public.user_profiles 
  DROP CONSTRAINT IF EXISTS user_profiles_document_type_check;

ALTER TABLE public.user_profiles 
  ADD CONSTRAINT user_profiles_document_type_check 
  CHECK (
    document_type IS NULL 
    OR document_type IN ('citizenship', 'passport', 'national_id', 'driving_license', 'voter_id', 'other')
  );
```

#### C. Fix Foreign Key Constraint ⚠️ **CRITICAL FIX**
**File:** `supabase/fix_user_profiles_foreign_key.sql`

```sql
-- Remove the foreign key constraint
ALTER TABLE public.user_profiles 
  DROP CONSTRAINT IF EXISTS user_profiles_id_fkey;
```

### 2. Application Code Fixes (TypeScript)
**File:** `src/app/admin/customers/page.tsx`

#### Changes Made:

**a. `handleAddCustomer` function:**
- Generates UUID using `crypto.randomUUID()` before inserting
- Converts empty strings to `null` for `document_type` and `gender`
- Uses `.trim()` method consistently for all string fields

**b. `handleEditCustomer` function:**
- Generates UUID when converting guest to registered customer
- Creates a `profileData` object with proper null handling
- Ensures `document_type` and `gender` empty strings are converted to `null`

## How to Apply the Fixes

### Step 1: Run SQL Migrations (⚠️ 3 QUERIES REQUIRED)

Execute all three SQL fixes in your Supabase SQL Editor:

#### Migration 1: Fix ID Column Default
```sql
ALTER TABLE public.user_profiles 
  ALTER COLUMN id SET DEFAULT gen_random_uuid();
```

#### Migration 2: Fix Document Type Constraint
```sql
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'user_profiles_document_type_check' 
    AND conrelid = 'public.user_profiles'::regclass
  ) THEN
    ALTER TABLE public.user_profiles 
      DROP CONSTRAINT user_profiles_document_type_check;
  END IF;
END $$;

ALTER TABLE public.user_profiles 
  ADD CONSTRAINT user_profiles_document_type_check 
  CHECK (
    document_type IS NULL 
    OR document_type IN ('citizenship', 'passport', 'national_id', 'driving_license', 'voter_id', 'other')
  );
```

#### Migration 3: Fix Foreign Key Constraint ⚠️ **CRITICAL**
```sql
-- Remove the foreign key to auth.users
ALTER TABLE public.user_profiles 
  DROP CONSTRAINT IF EXISTS user_profiles_id_fkey;

-- Verify it's removed
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conrelid = 'public.user_profiles'::regclass AND contype = 'f';
-- Should return empty result
```

### Step 2: Deploy Code Changes

The code changes are already applied. Rebuild and redeploy:

```bash
npm run build
# or for development
npm run dev
```

## Testing the Fixes

Test these scenarios after applying ALL 3 SQL migrations:

### 1. ✅ Add New Customer (Without Document Type)
- Go to Admin → Customers
- Click "Add Customer"
- Fill in name, email, phone
- Leave "Document Type" empty
- Submit
- **Expected:** Customer added successfully

### 2. ✅ Add New Customer (With Document Type)
- Add customer with document type selected
- Submit
- **Expected:** Customer added successfully

### 3. ✅ Edit Existing Customer
- Select any customer
- Click "Edit"
- Change any fields
- Submit
- **Expected:** Customer updated successfully

### 4. ✅ Convert Guest to Customer
- Find a guest customer
- Click "Edit"
- Add details
- Submit
- **Expected:** Guest converted successfully

## Important Design Notes

### What Removing the Foreign Key Means:

✅ **Advantages:**
- Admin can create customer records without auth credentials
- Customers exist purely for booking/invoice management
- Simpler workflow for admin-managed customers
- No need to generate passwords or handle email confirmations

⚠️ **Considerations:**
- Admin-created customers **cannot log in** to the system
- If they need login access later, they must sign up separately
- This creates a separate user profile (different from admin-created record)
- For rental businesses, this is typically acceptable behavior

### Alternative Approach (If Login Required)

If you need customers to have login access when created by admin, use the stored procedure in:
- **File:** `supabase/create_customer_with_auth.sql`

This creates both auth user and profile with a temporary password.

## Technical Details

### Why the Foreign Key Existed
Originally, `user_profiles` was designed to extend `auth.users` with a 1:1 relationship. This works well for self-registered users but creates friction for admin-managed customer records.

### The Solution
Removing the foreign key allows `user_profiles` to be:
1. **Auth-linked profiles**: When users sign up (has matching auth.users.id)
2. **Standalone customer records**: When admin creates them (independent UUID)

Both types coexist in the same table, serving different purposes.

## Verification Queries

### Check ID Column Default
```sql
SELECT column_name, column_default 
FROM information_schema.columns 
WHERE table_name = 'user_profiles' AND column_name = 'id';
```
**Expected:** `gen_random_uuid()`

### Check Document Type Constraint
```sql
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conname = 'user_profiles_document_type_check';
```
**Expected:** Includes `IS NULL OR`

### Check Foreign Key Removed
```sql
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conrelid = 'public.user_profiles'::regclass AND contype = 'f';
```
**Expected:** Empty result (no foreign keys)

## Related Files
- ✅ `supabase/fix_user_profiles_id_constraint.sql` - ID default fix
- ✅ `supabase/fix_document_type_constraint.sql` - Document type fix
- ✅ `supabase/fix_user_profiles_foreign_key.sql` - Foreign key fix (CRITICAL)
- 📋 `supabase/create_customer_with_auth.sql` - Alternative with auth (optional)
- ✅ `src/app/admin/customers/page.tsx` - Customer management UI
- 📋 `supabase/check_document_type_constraint.sql` - Diagnostic queries

## Status
✅ **FIXED** - All three database constraints have been identified and solutions provided. Run all 3 SQL migrations to resolve the issues completely.
