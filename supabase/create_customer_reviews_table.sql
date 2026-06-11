-- Create customer_reviews table
-- Run this in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_name VARCHAR(100) NOT NULL,
  customer_email VARCHAR(255),
  customer_phone VARCHAR(20),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title VARCHAR(200),
  review_text TEXT NOT NULL,
  vehicle_rented VARCHAR(200),
  booking_id UUID,
  is_verified BOOLEAN DEFAULT false,
  is_approved BOOLEAN DEFAULT false,
  is_featured BOOLEAN DEFAULT false,
  admin_reply TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_reviews_approved ON customer_reviews(is_approved);
CREATE INDEX IF NOT EXISTS idx_reviews_featured ON customer_reviews(is_featured);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON customer_reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON customer_reviews(created_at DESC);

-- Disable RLS for simplicity (admin manages reviews)
ALTER TABLE public.customer_reviews DISABLE ROW LEVEL SECURITY;

-- Add comment
COMMENT ON TABLE public.customer_reviews IS 'Customer reviews and testimonials for the car rental service';

SELECT 'customer_reviews table created successfully' AS result;
