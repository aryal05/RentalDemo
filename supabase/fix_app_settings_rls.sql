-- SIMPLE FIX: Allow all operations on app_settings table
-- Run this in Supabase SQL Editor

-- Disable RLS completely (simplest solution for settings table)
ALTER TABLE app_settings DISABLE ROW LEVEL SECURITY;

-- OR if you want RLS enabled but allow all operations:
-- ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
-- DROP POLICY IF EXISTS "allow_all" ON app_settings;
-- CREATE POLICY "allow_all" ON app_settings FOR ALL USING (true) WITH CHECK (true);

-- Verify the table exists and show current data
SELECT * FROM app_settings ORDER BY key;
