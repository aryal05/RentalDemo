# Fix: Customer Detail View - Timeline Display Issues

## Problem

In the customer detail view, the "Verification Timeline" section was showing:

❌ **Before:**
- **Profile Created:** `c2734cff...2a96` (showing UUID instead of date)
- **Verification Submitted:** `Pending` (no data)
- **Latest Admin Note:** `No note added yet` (no data)
- **Last Reviewed:** `Not reviewed yet` (no data)

## Root Cause

### Issue 1: Wrong Field Displayed
Line 583 was showing `shortId(row.id)` (the UUID) instead of `fmtDt(row.created_at)` (the creation date).

### Issue 2: Missing Database Columns
The following columns don't exist in the `user_profiles` table:
- `verification_submitted_at`
- `verification_reviewed_at`
- `verification_notes`

These fields were being referenced in the code but were never created in the database.

## Solutions Applied

### 1. Code Fix ✅ (Already Applied)

**File:** `src/app/admin/customers/page.tsx`

Changed line 583 from:
```typescript
<Timeline label="Profile Created" value={shortId(row.id)} />
```

To:
```typescript
<Timeline label="Profile Created" value={fmtDt(row.created_at)} />
```

### 2. Database Migration 📋 (You Need to Run This)

**File:** `supabase/add_verification_timeline_columns.sql`

Adds the missing columns to track verification timeline.

## How to Apply the Fix

### Step 1: Run the SQL Migration

Execute this SQL in your Supabase SQL Editor:

```sql
-- Add verification timeline columns
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_submitted_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_reviewed_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS verification_notes TEXT;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_verification_submitted 
  ON public.user_profiles(verification_submitted_at);

CREATE INDEX IF NOT EXISTS idx_user_profiles_verification_reviewed 
  ON public.user_profiles(verification_reviewed_at);

-- Verify columns were added
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'user_profiles' 
  AND column_name IN ('verification_submitted_at', 'verification_reviewed_at', 'verification_notes')
ORDER BY column_name;
```

### Step 2: Rebuild the Application

The code changes are already applied. Just rebuild:

```bash
npm run build
# or for development
npm run dev
```

## Expected Result After Fix

✅ **After:**
- **Profile Created:** `Jan 15, 2026, 2:30 PM` (actual creation date)
- **Verification Submitted:** `Jan 16, 2026, 3:45 PM` (when documents submitted) or `Pending`
- **Latest Admin Note:** Admin's note about verification or `No note added yet`
- **Last Reviewed:** `Jan 17, 2026, 10:15 AM` (when admin reviewed) or `Not reviewed yet`

## What the Columns Track

### `verification_submitted_at`
- Timestamp when customer submits their verification documents
- Updated automatically when customer uploads documents (or can be set by admin)
- Shows as "Pending" if NULL

### `verification_reviewed_at`  
- Timestamp when admin reviews the verification
- Updated automatically when admin approves/rejects verification
- Shows as "Not reviewed yet" if NULL

### `verification_notes`
- Text field for admin notes about the verification
- Set when admin approves/rejects (e.g., "Approved by admin review" or "Rejected: unclear document images")
- Shows as "No note added yet" if NULL

## Verification Query

After running the migration, check that columns exist:

```sql
\d user_profiles;
-- or
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'user_profiles' 
  AND column_name LIKE '%verification%';
```

## Related Code Sections

The detail view uses these fields in multiple places:

### Timeline Section (Lines 582-588)
Shows chronological verification events

### Verification Snapshot (Lines 530-533)
Shows quick stats in the sidebar

### Admin Actions
When admin approves/rejects, the `verification_reviewed_at` and `verification_notes` are automatically updated (see `handleVerification` function around line 151).

## Files Modified/Created

- ✅ `src/app/admin/customers/page.tsx` - Fixed display of Profile Created date
- 📋 `supabase/add_verification_timeline_columns.sql` - Adds missing columns

## Status

✅ **Code Fixed** - Profile Created now shows proper date
📋 **SQL Pending** - Run the migration to add verification timeline columns

After running the SQL migration, all timeline fields will be dynamic and show actual data from the database!
