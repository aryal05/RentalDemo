-- =====================================================================
-- Add trip_emails_sent column to bookings table
-- Tracks which automatic emails have been sent (prevents duplicates)
-- =====================================================================

-- Add JSONB column to track sent trip emails
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS trip_emails_sent JSONB DEFAULT '{}';

-- Example structure:
-- {
--   "trip_started": "2026-07-15T10:00:00Z",
--   "trip_completed": "2026-07-20T10:00:00Z"
-- }

-- Comment for documentation
COMMENT ON COLUMN bookings.trip_emails_sent IS 'Tracks which automatic trip emails have been sent. Keys: trip_started, trip_completed. Values: ISO timestamp when sent.';
