# Fixes Applied - June 2026

## Summary of Issues & Solutions

### 1. ❌ CRITICAL: RLS Infinite Recursion (500 Errors)

**Problem:** The `user_profiles` table RLS policy was querying `user_profiles` to check the current user's role, which triggered the same policy recursively, causing all 500 errors on:
- `/user_profiles`
- `/vehicle_inspections`
- `/expenses`
- And any table that checked user role

**Root Cause:**
```sql
-- OLD (BROKEN) - Infinite recursion
USING (
  EXISTS (
    SELECT 1 FROM public.user_profiles  -- ← This triggers the same policy again!
    WHERE user_profiles.id = auth.uid() 
    AND user_profiles.role IN ('super_admin', 'admin')
  )
)
```

**Solution:** Created `supabase/fix_rls_infinite_recursion.sql` which:
1. Creates a `SECURITY DEFINER` function `get_my_role()` that bypasses RLS
2. Updates all policies to use this function instead of direct table queries

**Action Required:**
```
Run this SQL file in Supabase SQL Editor:
supabase/fix_rls_infinite_recursion.sql
```

---

### 2. ✅ Role-Based Access Control for Admin Panel

**Problem:** Staff members could see the sidebar and access admin pages they shouldn't.

**Requirements:**
- **Super Admin:** Full access, can create all roles (super_admin, admin, staff)
- **Admin:** Full access, can only create staff accounts
- **Staff:** No sidebar visible, limited access

**Changes Made:**

**File:** `src/app/admin/layout.tsx`
- `getNavItems()` now returns empty array for staff role
- Desktop sidebar wrapped in `{!isStaff && (...)}` conditional
- Mobile sidebar wrapped in `{mobileOpen && !isStaff && (...)}` conditional  
- Menu toggle button wrapped in `{!isStaff && (...)}` conditional

**File:** `src/app/admin/admins/page.tsx` (already implemented)
- Super Admin: Can see all roles, can create super_admin/admin/staff
- Admin: Can only see staff, can only create staff
- Staff: Cannot see admin users list, cannot create accounts

---

### 3. ✅ Vehicle Inspection Auto-Save Feature

**Problem:** When switching between "Before Trip" and "After Trip" tabs, unsaved changes were lost.

**Solution:** Implemented auto-save functionality that:
1. **Loads existing data:** On mount, checks if an inspection already exists for this booking/type and loads it
2. **Auto-saves on tab switch:** When visibility changes or when switching tabs, saves automatically
3. **Debounced auto-save:** Saves after 3 seconds of inactivity when changes are detected
4. **Visual indicators:** Shows "Unsaved changes", "Auto-saving...", or "Saved" status

**Changes Made:**

**File:** `src/components/admin/VehicleInspection.tsx`
- Added `existingInspectionId` state to track if editing existing inspection
- Added `hasChanges` state to track unsaved modifications
- Added `autoSave()` function that saves to database
- Added visibility change listener for auto-save on tab switch
- Added debounced auto-save (3 second delay after changes)
- Updated all input handlers to call `markChanged()`
- Updated submit to use upsert logic
- Added visual status indicators (Unsaved/Saving/Saved)

**File:** `src/app/admin/bookings/page.tsx` (previous change)
- Renders both Before/After inspection components with CSS visibility toggle
- Preserves React component state when switching tabs

**New SQL File:** `supabase/add_inspection_items_constraint.sql`
- Adds unique constraint on (inspection_id, part_id) for upsert support

**Action Required:**
```
Run in Supabase SQL Editor:
supabase/add_inspection_items_constraint.sql
```

---

### 4. ✅ Mobile Responsiveness & UI Fixes

**Problem:** Multiple UI issues on mobile devices:
- Invoice PDF wouldn't download on iOS Safari / Android Chrome
- Header had too much space on the right side on small devices
- Inspection page modals and tables not mobile-friendly
- Bookings page was auto-redirecting to individual booking detail

**Solutions Applied:**

#### 4.1 Invoice Mobile PDF Download
**File:** `src/components/Invoice.tsx`
- Added jsPDF fallback for mobile devices (iOS/Android detection)
- Desktop continues to use print-to-PDF
- Made all grid sections responsive (`grid-cols-1 sm:grid-cols-2`)
- Made line items table responsive with min-width and overflow scroll
- Made terms section single column on mobile
- Made signature section responsive
- Payment section responsive with proper mobile styling

#### 4.2 Header Spacing Fix
**File:** `src/app/admin/layout.tsx`
- Reduced header padding on mobile (`px-3 py-2 sm:px-6 sm:py-3`)
- Reduced icon sizes on mobile (`text-[18px] sm:text-[20px]`)
- Tighter gaps between header elements (`gap-1 sm:gap-2`)
- Avatar and profile section more compact on mobile
- Search input responsive

#### 4.3 Bookings Auto-Redirect Fix
**File:** `src/app/admin/bookings/page.tsx`
- Removed `sessionStorage.getItem('adminBookingDetailId')` from useEffect
- Now only uses URL params for detail view navigation

#### 4.4 Inspections Page Mobile Responsiveness
**File:** `src/app/admin/inspections/page.tsx`
- **Damage Invoice Modal:** Now fully responsive
  - Single column form fields on mobile, two columns on desktop
  - Damage items now use card layout on mobile, grid on desktop
  - Buttons stack properly on mobile
  - Proper padding and spacing adjustments
- **Inspection History List:** Added mobile card view
  - On mobile: Shows compact cards with key info
  - On desktop: Full table view
- **Detail View:** More compact on mobile
  - Smaller fonts and padding
  - Responsive grid for status cards
  - Table with horizontal scroll for damaged parts

---

## Files Modified

1. `supabase/fix_rls_infinite_recursion.sql` - **NEW FILE** (run in Supabase)
2. `supabase/add_inspection_items_constraint.sql` - **NEW FILE** (run in Supabase)
3. `src/app/admin/layout.tsx` - Staff sidebar visibility + Header mobile fixes
4. `src/app/admin/bookings/page.tsx` - Inspection tab state + Auto-redirect fix
5. `src/components/admin/VehicleInspection.tsx` - Auto-save functionality
6. `src/components/Invoice.tsx` - Mobile PDF download + Responsive design
7. `src/app/admin/inspections/page.tsx` - Full mobile responsiveness

---

## Required Manual Action

### Run the SQL Files in Supabase

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Navigate to **SQL Editor**

**File 1 - RLS Fix (REQUIRED):**
3. Open `supabase/fix_rls_infinite_recursion.sql`
4. Copy contents → Paste in SQL Editor → Run
5. Verify: "RLS infinite recursion fix applied successfully!"

**File 2 - Inspection Constraint (REQUIRED for auto-save):**
6. Open `supabase/add_inspection_items_constraint.sql`
7. Copy contents → Paste in SQL Editor → Run
8. Verify: "Inspection items constraint setup complete!"

### Test the Fixes

1. **Login Test:** Log in as any admin role - should no longer get 500 errors
2. **Staff Test:** Log in as staff - sidebar should NOT be visible
3. **Admin Test:** Log in as admin - Admin Roles page should only allow creating staff
4. **Super Admin Test:** Log in as super_admin - should have full access
5. **Inspection Test:** Open a booking, start inspection, make changes, switch tabs - changes should persist
6. **Mobile Test:** 
   - Open Invoice on mobile device - Download PDF should work
   - Check header spacing on mobile - should be compact
   - Check Inspections page on mobile - should show card view
   - Open Bookings page - should NOT auto-redirect to a specific booking

---

## Troubleshooting

If you still see 500 errors after running the SQL:

1. Check Supabase logs for the actual error message
2. Make sure the `get_my_role()` function was created:
   ```sql
   SELECT public.get_my_role();
   ```
3. Verify RLS is enabled on the tables:
   ```sql
   SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
   ```

### Mobile PDF Download Not Working?

1. Make sure jsPDF is installed: `npm install jspdf`
2. The download should trigger automatically on mobile devices
3. If using iOS Safari, the PDF may open in a new tab instead of downloading - this is normal iOS behavior
