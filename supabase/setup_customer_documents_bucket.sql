-- =====================================================================
-- Setup customer-documents Storage Bucket
-- For storing license and citizenship document images
-- =====================================================================

-- Create the storage bucket for customer documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-documents',
  'customer-documents',
  true,
  5242880,  -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload files
CREATE POLICY "Allow authenticated uploads to customer-documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'customer-documents');

-- Allow public read access
CREATE POLICY "Allow public read from customer-documents"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'customer-documents');

-- Allow authenticated users to update their files
CREATE POLICY "Allow authenticated update in customer-documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'customer-documents')
WITH CHECK (bucket_id = 'customer-documents');

-- Allow authenticated users to delete files
CREATE POLICY "Allow authenticated delete from customer-documents"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'customer-documents');
