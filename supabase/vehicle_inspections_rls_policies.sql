-- =====================================================================
-- Fix RLS Policies for Vehicle Inspections Table
-- Allows super_admin, admin, and staff roles to view and manage inspections
-- =====================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "vehicle_inspections_select_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_insert_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_update_policy" ON public.vehicle_inspections;
DROP POLICY IF EXISTS "vehicle_inspections_delete_policy" ON public.vehicle_inspections;

-- Create new policies
CREATE POLICY "vehicle_inspections_select_policy" ON public.vehicle_inspections
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin', 'staff')
    )
  );

CREATE POLICY "vehicle_inspections_insert_policy" ON public.vehicle_inspections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin', 'staff')
    )
  );

CREATE POLICY "vehicle_inspections_update_policy" ON public.vehicle_inspections
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin', 'staff')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin', 'staff')
    )
  );

CREATE POLICY "vehicle_inspections_delete_policy" ON public.vehicle_inspections
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles 
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('super_admin', 'admin')
    )
  );

-- Enable RLS if not already enabled
ALTER TABLE public.vehicle_inspections ENABLE ROW LEVEL SECURITY;
