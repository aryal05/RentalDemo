-- =====================================================================
-- Add unique constraint on inspection_items for upsert support
-- This allows auto-save to work properly when updating existing items
-- Run this in Supabase SQL Editor
-- =====================================================================

-- Add unique constraint on inspection_id + part_id combination
-- This prevents duplicate parts per inspection and enables upsert
DO $$
BEGIN
  -- Check if the constraint already exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'inspection_items_inspection_id_part_id_key'
  ) THEN
    ALTER TABLE public.inspection_items 
    ADD CONSTRAINT inspection_items_inspection_id_part_id_key 
    UNIQUE (inspection_id, part_id);
    
    RAISE NOTICE 'Unique constraint added successfully!';
  ELSE
    RAISE NOTICE 'Constraint already exists, skipping.';
  END IF;
END $$;

SELECT 'Inspection items constraint setup complete!' AS result;
