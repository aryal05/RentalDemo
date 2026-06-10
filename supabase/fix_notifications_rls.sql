-- Fix notifications table RLS to allow public inserts (for triggers and public forms)
-- Run this in Supabase SQL Editor

-- First, check if notifications table exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'notifications' AND table_schema = 'public') THEN
    RAISE NOTICE 'Notifications table does not exist, creating it...';
    
    CREATE TABLE public.notifications (
      id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
      user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
      is_admin BOOLEAN DEFAULT FALSE,
      type VARCHAR(50) NOT NULL,
      title VARCHAR(255) NOT NULL,
      body TEXT,
      link_url VARCHAR(500),
      metadata JSONB DEFAULT '{}',
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
    
    CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
    CREATE INDEX idx_notifications_is_admin ON public.notifications(is_admin);
    CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);
  END IF;
END $$;

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Public can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Allow public insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can view admin notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their notifications" ON public.notifications;

-- Allow ANYONE (including anonymous/public) to insert notifications
-- This is needed for triggers that fire on public form submissions
CREATE POLICY "Public can insert notifications"
ON public.notifications
FOR INSERT
TO public
WITH CHECK (true);

-- Users can view their own notifications
CREATE POLICY "Users can view their notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid() 
  OR (is_admin = true AND EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_profiles.id = auth.uid() 
    AND user_profiles.role IN ('super_admin', 'admin', 'staff')
  ))
);

-- Users can update (mark as read) their own notifications
CREATE POLICY "Users can update their notifications"
ON public.notifications
FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid() 
  OR (is_admin = true AND EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_profiles.id = auth.uid() 
    AND user_profiles.role IN ('super_admin', 'admin', 'staff')
  ))
)
WITH CHECK (
  user_id = auth.uid() 
  OR (is_admin = true AND EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_profiles.id = auth.uid() 
    AND user_profiles.role IN ('super_admin', 'admin', 'staff')
  ))
);

-- Grant permissions
GRANT INSERT ON public.notifications TO anon;
GRANT INSERT ON public.notifications TO authenticated;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

-- Also make the notify function use SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION notify_vendor_enquiry()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO notifications (
    user_id,
    is_admin,
    type,
    title,
    body,
    link_url,
    metadata
  ) VALUES (
    NULL,
    true,
    'vendor_enquiry',
    'New Vendor Enquiry from ' || NEW.full_name,
    NEW.business_name || ' - ' || NEW.city || ' (' || NEW.fleet_count || ' cars)',
    '/admin/vendor-enquiries',
    jsonb_build_object(
      'enquiry_id', NEW.id,
      'business_name', NEW.business_name,
      'email', NEW.email,
      'phone', NEW.phone
    )
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- If notification fails, don't block the enquiry submission
  RAISE WARNING 'Failed to create notification: %', SQLERRM;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
DROP TRIGGER IF EXISTS trigger_notify_vendor_enquiry ON vendor_enquiries;
CREATE TRIGGER trigger_notify_vendor_enquiry
  AFTER INSERT ON vendor_enquiries
  FOR EACH ROW
  EXECUTE FUNCTION notify_vendor_enquiry();

SELECT 'Notifications RLS fixed successfully!' AS result;
