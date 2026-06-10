-- Setup vendor-images storage bucket for vendor enquiry submissions
-- Run this in Supabase SQL Editor

-- Create the storage bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vendor-images',
  'vendor-images',
  true,  -- Make bucket public for easy image access
  5242880,  -- 5MB file size limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow public uploads to vendor-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads from vendor-images" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads to vendor-images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload vendor images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view vendor images" ON storage.objects;

-- Create policy to allow anyone (including anonymous) to upload images
CREATE POLICY "Anyone can upload vendor images"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (bucket_id = 'vendor-images');

-- Create policy to allow anyone to view/download images
CREATE POLICY "Anyone can view vendor images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'vendor-images');

-- Grant permissions
GRANT ALL ON storage.objects TO anon;
GRANT ALL ON storage.objects TO authenticated;
GRANT ALL ON storage.buckets TO anon;
GRANT ALL ON storage.buckets TO authenticated;

-- Also ensure vendor_enquiries table has proper RLS policies
ALTER TABLE public.vendor_enquiries ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can insert vendor enquiries" ON public.vendor_enquiries;
DROP POLICY IF EXISTS "Admins can view vendor enquiries" ON public.vendor_enquiries;

-- Allow anyone to submit vendor enquiries
CREATE POLICY "Anyone can insert vendor enquiries"
ON public.vendor_enquiries
FOR INSERT
TO public
WITH CHECK (true);

-- Allow authenticated users (admins) to view all enquiries
CREATE POLICY "Admins can view vendor enquiries"
ON public.vendor_enquiries
FOR SELECT
TO authenticated
USING (true);

-- Grant permissions on vendor_enquiries table
GRANT INSERT ON public.vendor_enquiries TO anon;
GRANT INSERT ON public.vendor_enquiries TO authenticated;
GRANT SELECT ON public.vendor_enquiries TO authenticated;
