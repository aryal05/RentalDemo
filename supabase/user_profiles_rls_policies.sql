-- =====================================================================
-- Fix RLS Policies for User Profiles Table
-- Allows authenticated users to read their own profile
-- Allows super_admin and admin to read all profiles
-- =====================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "user_profiles_select_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_insert_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_update_policy" ON public.user_profiles;
DROP POLICY IF EXISTS "user_profiles_delete_policy" ON public.user_profiles;

-- Create new policies
CREATE POLICY "user_profiles_select_policy" ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (
    -- Users can see their own profile
    id = auth.uid()
    OR
    -- Super admin and admin can see all profiles
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin')
    )
  );

CREATE POLICY "user_profiles_insert_policy" ON public.user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    -- Only super_admin and admin can insert profiles
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin')
    )
  );

CREATE POLICY "user_profiles_update_policy" ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (
    -- Users can update their own profile
    id = auth.uid()
    OR
    -- Super admin and admin can update any profile
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin')
    )
  )
  WITH CHECK (
    -- Users can update their own profile
    id = auth.uid()
    OR
    -- Super admin and admin can update any profile
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin')
    )
  );

CREATE POLICY "user_profiles_delete_policy" ON public.user_profiles
  FOR DELETE
  TO authenticated
  USING (
    -- Only super_admin can delete profiles
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role = 'super_admin'
    )
  );

-- Enable RLS if not already enabled
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
