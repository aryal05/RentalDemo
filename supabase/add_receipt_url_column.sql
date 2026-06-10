-- Add receipt_url column to payments table for customer payment receipt images
-- Run this in Supabase SQL Editor

-- Add the receipt_url column if it doesn't exist
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS receipt_url TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.payments.receipt_url IS 'URL to the customer uploaded payment receipt image';

-- Grant access
GRANT ALL ON public.payments TO authenticated;
GRANT ALL ON public.payments TO anon;
