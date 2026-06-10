-- =====================================================================
-- FIX: Infinite Recursion in RLS Policies
-- 
-- PROBLEM: The user_profiles RLS policy queries user_profiles to check
-- the user's role, which triggers the same policy check recursively.
--
-- SOLUTION: Use a SECURITY DEFINER function to bypass RLS when checking
-- the current user's role.
--
-- Run this in Supabase SQL Editor
-- =====================================================================

-- Step 1: Create a helper function that bypasses RLS to get user role
-- This function runs with elevated privileges (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM public.user_profiles WHERE id = auth.uid();
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

-- Step 2: Drop all existing policies on user_profiles
DROP POLICY IF EXISTS "user_profiles_select_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_insert_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_update_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_delete_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.user_profiles;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.user_profiles;
DROP POLICY IF EXISTS "Enable update for users based on email" ON public.user_profiles;

-- Step 3: Create new policies using the helper function
-- SELECT: Users can see their own profile, admins/super_admins can see all
CREATE POLICY "user_profiles_select_policy" ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR
    public.get_my_role() IN ('super_admin', 'admin', 'staff')
  );

-- INSERT: Only super_admin and admin can create new profiles
CREATE POLICY "user_profiles_insert_policy" ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() IN ('super_admin', 'admin')
  );

-- UPDATE: Users can update own profile, admins can update any
CREATE POLICY "user_profiles_update_policy" ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    id = auth.uid()
    OR
    public.get_my_role() IN ('super_admin', 'admin')
  )
  WITH CHECK (
    id = auth.uid()
    OR
    public.get_my_role() IN ('super_admin', 'admin')
  );

-- DELETE: Only super_admin can delete profiles
CREATE POLICY "user_profiles_delete_policy" ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() = 'super_admin'
  );

-- Step 4: Fix vehicle_inspections policies (same pattern)
DROP POLICY IF EXISTS "vehicle_inspections_select_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_insert_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_update_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_delete_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "Allow all vehicle_inspections" ON public.vehicle_inspections;

CREATE POLICY "vehicle_inspections_select_policy" ON public.vehicle_inspections
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

CREATE POLICY "vehicle_inspections_insert_policy" ON public.vehicle_inspections
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

CREATE POLICY "vehicle_inspections_update_policy" ON public.vehicle_inspections
  FOR UPDATE TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

CREATE POLICY "vehicle_inspections_delete_policy" ON public.vehicle_inspections
  FOR DELETE TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'));

-- Step 5: Fix inspection_items policies
DROP POLICY IF EXISTS "Allow all inspection_items" ON public.inspection_items;
DROP POLICY IF EXISTS "inspection_items_all_policy" ON public.inspection_items;
DROP POLICY IF EXISTS "inspection_items_select_policy" ON public.inspection_items;
DROP POLICY IF EXISTS "inspection_items_insert_policy" ON public.inspection_items;
DROP POLICY IF EXISTS "inspection_items_update_policy" ON public.inspection_items;
DROP POLICY IF EXISTS "inspection_items_delete_policy" ON public.inspection_items;

CREATE POLICY "inspection_items_all_policy" ON public.inspection_items
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

-- Step 6: Fix expenses policies
DROP POLICY IF EXISTS "expenses_select_policy" ON public.expenses;
DROP POLICY IF EXISTS "expenses_insert_policy" ON public.expenses;
DROP POLICY IF EXISTS "expenses_update_policy" ON public.expenses;
DROP POLICY IF EXISTS "expenses_delete_policy" ON public.expenses;

CREATE POLICY "expenses_select_policy" ON public.expenses
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin', 'staff'));

CREATE POLICY "expenses_insert_policy" ON public.expenses
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

CREATE POLICY "expenses_update_policy" ON public.expenses
  FOR UPDATE TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'admin'));

CREATE POLICY "expenses_delete_policy" ON public.expenses
  FOR DELETE TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'admin'));

-- Step 7: Ensure RLS is enabled on all tables
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Verify the fix
SELECT 'RLS infinite recursion fix applied successfully!' AS result;
SELECT 'Test your login now - the 500 errors should be resolved.' AS next_step;
