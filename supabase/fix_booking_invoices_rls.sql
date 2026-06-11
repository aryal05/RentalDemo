-- Disable RLS on booking_invoices table to fix invoice save issues
-- Run this in Supabase SQL Editor

-- First, ensure the table exists
CREATE TABLE IF NOT EXISTS public.booking_invoices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL UNIQUE,
  invoice_data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Disable RLS to allow all operations (for admin functionality)
ALTER TABLE public.booking_invoices DISABLE ROW LEVEL SECURITY;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_booking_invoices_booking ON public.booking_invoices(booking_id);

SELECT 'booking_invoices RLS disabled successfully' AS result;
