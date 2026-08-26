-- Booking cancellation proration, vehicle ownership, vendor settlement, and vehicle documents.
-- Run once in the Supabase SQL editor before deploying the matching application code.
-- Diagnostic (only needed if automatic base-table detection reports an error):
-- SELECT * FROM information_schema.view_table_usage
-- WHERE view_schema = 'public' AND view_namei want t builda code for the  = 'bookings';

CREATE TABLE IF NOT EXISTS public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  bank_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.vendor_enquiries ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_vendor_enquiries_vendor ON public.vendor_enquiries(vendor_id);
UPDATE public.vendor_enquiries enquiry
SET vendor_id = vendor.id
FROM public.vendors vendor
WHERE enquiry.vendor_id IS NULL
  AND enquiry.status = 'approved'
  AND (lower(COALESCE(enquiry.email, '')) = lower(COALESCE(vendor.email, ''))
       OR lower(enquiry.business_name) = lower(vendor.name));

ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS owner_type TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES public.vendors(id) ON DELETE SET NULL;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS vendor_share_percent NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE public.vehicles DROP CONSTRAINT IF EXISTS vehicles_owner_type_check;
ALTER TABLE public.vehicles ADD CONSTRAINT vehicles_owner_type_check CHECK (owner_type IN ('admin', 'vendor'));
ALTER TABLE public.vehicles DROP CONSTRAINT IF EXISTS vehicles_vendor_share_percent_check;
ALTER TABLE public.vehicles ADD CONSTRAINT vehicles_vendor_share_percent_check CHECK (vendor_share_percent BETWEEN 0 AND 100);

CREATE TABLE IF NOT EXISTS public.vehicle_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('bluebook', 'insurance', 'other')),
  document_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  storage_path TEXT,
  mime_type TEXT,
  expires_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_vehicle ON public.vehicle_documents(vehicle_id);

-- `bookings` is a view in the current database. Add fields to its real base table,
-- then append those fields booking th smit nbkj ke hwy my name is samir hey my name  shy hey mm my name is samir an d i think i am tir pping some whtr  to the existing view without changing its joins/filters.
DO $$
DECLARE
  v_relation_kind "char";
  v_base_table TEXT;
  v_view_definition TEXT;
  v_new_view_definition TEXT;
  v_base_alias TEXT;
  v_alias_match TEXT[];
BEGIN
  SELECT c.relkind INTO v_relation_kind
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'bookings';

  IF v_relation_kind IN ('v', 'm') THEN
    -- Select the view dependency that has the core booking columns. This avoids
    -- accidentally choosing joined tables such as vehicles or user_profiles.
    SELECT u.table_name INTO v_base_table
    FROM information_schema.view_table_usage u
    JOIN information_schema.columns c
      ON c.table_schema = u.table_schema AND c.table_name = u.table_name
    JOIN pg_namespace bn ON bn.nspname = u.table_schema
    JOIN pg_class bc ON bc.relnamespace = bn.oid AND bc.relname = u.table_name AND bc.relkind IN ('r', 'p')
    WHERE u.view_schema = 'public' AND u.view_name = 'bookings'
      AND u.table_schema = 'public'
      AND c.column_name IN ('id', 'start_date', 'end_date', 'total_amount')
    GROUP BY u.table_name
    HAVING COUNT(DISTINCT c.column_name) = 4
    ORDER BY CASE WHEN u.table_name IN ('vehicle_bookings', 'rental_bookings', 'booking_requests', 'reservations') THEN 0 ELSE 1 END,
             u.table_name
    LIMIT 1;

    IF v_base_table IS NULL THEN
      RAISE EXCEPTION 'Could not identify the base table behind public.bookings. Run the diagnostic query documented at the top of this migration.';
    END IF;
  ELSIF v_relation_kind IN ('r', 'p') THEN
    v_base_table := 'bookings';
  ELSE
    RAISE EXCEPTION 'public.bookings does not exist or is not a table/view';
  END IF;

  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cancellation_date DATE', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS cancellation_reason TEXT', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS used_days INTEGER', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS original_base_amount NUMERIC(12,2)', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS original_discount_amount NUMERIC(12,2)', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS original_total_amount NUMERIC(12,2)', v_base_table);
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS refund_due NUMERIC(12,2) NOT NULL DEFAULT 0', v_base_table);

  IF v_relation_kind = 'v' AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = 'cancellation_date'
  ) THEN
    SELECT pg_get_viewdef('public.bookings'::regclass, true) INTO v_view_definition;
    v_alias_match := regexp_match(
      v_view_definition,
      '(?:public\.)?' || v_base_table || '\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)',
      'i'
    );
    v_base_alias := COALESCE(v_alias_match[1], v_base_table);
    IF lower(v_base_alias) IN ('where', 'left', 'right', 'inner', 'full', 'cross', 'join', 'on', 'group', 'order', 'limit', 'offset') THEN
      v_base_alias := v_base_table;
    END IF;

    v_new_view_definition := regexp_replace(
      v_view_definition,
      '\s+FROM\s+',
      format(', %1$I.cancellation_date, %1$I.cancelled_at, %1$I.cancellation_reason, %1$I.used_days, %1$I.original_base_amount, %1$I.original_discount_amount, %1$I.original_total_amount, %1$I.refund_due FROM ', v_base_alias),
      'i'
    );
    IF v_new_view_definition = v_view_definition THEN
      RAISE EXCEPTION 'Could not extend the public.bookings view definition automatically';
    END IF;
    EXECUTE 'CREATE OR REPLACE VIEW public.bookings AS ' || v_new_view_definition;
  END IF;

  RAISE NOTICE 'Cancellation fields installed on public.% and exposed through public.bookings', v_base_table;
END $$;

-- Trip-email tracking belongs on the real booking table. Expose it through the
-- public.bookings view for reads, while writes use the RPC below so PostgREST
-- never attempts to update a view-only/missing cached column.
DO $$
DECLARE
  v_relation_kind "char";
  v_base_table TEXT;
  v_view_definition TEXT;
  v_new_view_definition TEXT;
  v_base_alias TEXT;
  v_alias_match TEXT[];
BEGIN
  SELECT c.relkind INTO v_relation_kind
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'bookings';

  IF v_relation_kind = 'v' THEN
    SELECT u.table_name INTO v_base_table
    FROM information_schema.view_table_usage u
    JOIN information_schema.columns c
      ON c.table_schema = u.table_schema AND c.table_name = u.table_name
    WHERE u.view_schema = 'public' AND u.view_name = 'bookings'
      AND u.table_schema = 'public'
      AND c.column_name IN ('id', 'start_date', 'end_date', 'total_amount')
    GROUP BY u.table_name
    HAVING COUNT(DISTINCT c.column_name) = 4
    ORDER BY CASE WHEN u.table_name = 'vehicle_bookings' THEN 0 ELSE 1 END, u.table_name
    LIMIT 1;
  ELSIF v_relation_kind IN ('r', 'p') THEN
    v_base_table := 'bookings';
  ELSE
    RAISE EXCEPTION 'public.bookings must be a regular view or table';
  END IF;

  IF v_base_table IS NULL THEN
    RAISE EXCEPTION 'Could not identify the base table behind public.bookings';
  END IF;

  EXECUTE format(
    'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS trip_emails_sent JSONB NOT NULL DEFAULT ''{}''::jsonb',
    v_base_table
  );

  IF v_relation_kind = 'v' AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookings'
      AND column_name = 'trip_emails_sent'
  ) THEN
    SELECT pg_get_viewdef('public.bookings'::regclass, true) INTO v_view_definition;
    v_alias_match := regexp_match(
      v_view_definition,
      '(?:public\.)?' || v_base_table || '\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)',
      'i'
    );
    v_base_alias := COALESCE(v_alias_match[1], v_base_table);
    IF lower(v_base_alias) IN ('where', 'left', 'right', 'inner', 'full', 'cross', 'join', 'on', 'group', 'order', 'limit', 'offset') THEN
      v_base_alias := v_base_table;
    END IF;

    v_new_view_definition := regexp_replace(
      v_view_definition,
      '\s+FROM\s+',
      format(', %1$I.trip_emails_sent FROM ', v_base_alias),
      'i'
    );
    IF v_new_view_definition = v_view_definition THEN
      RAISE EXCEPTION 'Could not expose trip_emails_sent through public.bookings';
    END IF;
    EXECUTE 'CREATE OR REPLACE VIEW public.bookings AS ' || v_new_view_definition;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_booking_trip_emails_sent(
  p_booking_id UUID,
  p_emails_sent JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_base_table TEXT;
  v_saved JSONB;
BEGIN
  SELECT u.table_name INTO v_base_table
  FROM information_schema.view_table_usage u
  JOIN information_schema.columns c
    ON c.table_schema = u.table_schema AND c.table_name = u.table_name
  WHERE u.view_schema = 'public' AND u.view_name = 'bookings'
    AND u.table_schema = 'public'
    AND c.column_name IN ('id', 'start_date', 'end_date', 'total_amount')
  GROUP BY u.table_name
  HAVING COUNT(DISTINCT c.column_name) = 4
  ORDER BY CASE WHEN u.table_name = 'vehicle_bookings' THEN 0 ELSE 1 END, u.table_name
  LIMIT 1;
  v_base_table := COALESCE(v_base_table, 'bookings');

  EXECUTE format(
    'UPDATE public.%I SET trip_emails_sent = COALESCE($2, ''{}''::jsonb), updated_at = NOW() WHERE id = $1 RETURNING trip_emails_sent',
    v_base_table
  ) INTO v_saved USING p_booking_id, p_emails_sent;

  IF v_saved IS NULL THEN RAISE EXCEPTION 'Booking not found'; END IF;
  RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.set_booking_trip_emails_sent(UUID, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_booking_trip_emails_sent(UUID, JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_booking_trip_emails_sent(UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_booking_status(
  p_booking_id UUID,
  p_status TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_base_table TEXT;
  v_saved JSONB;
BEGIN
  IF p_status NOT IN ('pending', 'confirmed', 'active', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid booking status: %', p_status;
  END IF;

  SELECT u.table_name INTO v_base_table
  FROM information_schema.view_table_usage u
  JOIN information_schema.columns c
    ON c.table_schema = u.table_schema AND c.table_name = u.table_name
  WHERE u.view_schema = 'public' AND u.view_name = 'bookings'
    AND u.table_schema = 'public'
    AND c.column_name IN ('id', 'start_date', 'end_date', 'total_amount')
  GROUP BY u.table_name
  HAVING COUNT(DISTINCT c.column_name) = 4
  ORDER BY CASE WHEN u.table_name = 'vehicle_bookings' THEN 0 ELSE 1 END, u.table_name
  LIMIT 1;
  v_base_table := COALESCE(v_base_table, 'bookings');

  EXECUTE format(
    'UPDATE public.%I AS t SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING to_jsonb(t)',
    v_base_table
  ) INTO v_saved USING p_booking_id, p_status;

  IF v_saved IS NULL THEN RAISE EXCEPTION 'Booking not found'; END IF;
  RETURN v_saved;
END;
$$;

REVOKE ALL ON FUNCTION public.set_booking_status(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_booking_status(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_booking_status(UUID, TEXT) TO authenticated;

CREATE TABLE IF NOT EXISTS public.booking_document_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL,
  vehicle_document_id UUID REFERENCES public.vehicle_documents(id) ON DELETE SET NULL,
  document_type TEXT NOT NULL,
  document_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'failed')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  error_message TEXT
);
ALTER TABLE public.booking_document_deliveries ADD COLUMN IF NOT EXISTS delivery_event TEXT NOT NULL DEFAULT 'booking_confirmation';
CREATE INDEX IF NOT EXISTS idx_booking_document_deliveries_booking ON public.booking_document_deliveries(booking_id);
CREATE INDEX IF NOT EXISTS idx_booking_document_deliveries_event ON public.booking_document_deliveries(booking_id, delivery_event, delivery_status);

CREATE TABLE IF NOT EXISTS public.vendor_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
  period_month DATE NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  paid_on DATE,
  payment_reference TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(vendor_id, period_month)
);

CREATE OR REPLACE FUNCTION public.cancel_booking_prorated(
  p_booking_id UUID,
  p_cancellation_date DATE,
  p_reason TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  b JSONB;
  v_base_table TEXT;
  v_original_days INTEGER;
  v_used_days INTEGER;
  v_original_base NUMERIC(12,2);
  v_daily_rate NUMERIC(12,4);
  v_base NUMERIC(12,2);
  v_discount NUMERIC(12,2);
  v_total NUMERIC(12,2);
BEGIN
  SELECT u.table_name INTO v_base_table
  FROM information_schema.view_table_usage u
  JOIN information_schema.columns c
    ON c.table_schema = u.table_schema AND c.table_name = u.table_name
  JOIN pg_namespace bn ON bn.nspname = u.table_schema
  JOIN pg_class bc ON bc.relnamespace = bn.oid AND bc.relname = u.table_name AND bc.relkind IN ('r', 'p')
  WHERE u.view_schema = 'public' AND u.view_name = 'bookings'
    AND u.table_schema = 'public'
    AND c.column_name IN ('id', 'start_date', 'end_date', 'total_amount')
  GROUP BY u.table_name
  HAVING COUNT(DISTINCT c.column_name) = 4
  ORDER BY CASE WHEN u.table_name IN ('vehicle_bookings', 'rental_bookings', 'booking_requests', 'reservations') THEN 0 ELSE 1 END,
           u.table_name
  LIMIT 1;
  v_base_table := COALESCE(v_base_table, 'bookings');

  EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id = $1 FOR UPDATE', v_base_table)
    INTO b USING p_booking_id;
  IF b IS NULL THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF p_cancellation_date < (b->>'start_date')::date OR p_cancellation_date > (b->>'end_date')::date THEN
    RAISE EXCEPTION 'Cancellation date must be within the booked dates';
  END IF;
  v_original_days := GREATEST(1, ((b->>'end_date')::date - (b->>'start_date')::date) + 1);
  v_used_days := GREATEST(1, (p_cancellation_date - (b->>'start_date')::date) + 1);
  v_original_base := COALESCE((b->>'original_base_amount')::numeric, (b->>'base_amount')::numeric, (b->>'total_amount')::numeric, 0);
  v_daily_rate := v_original_base / v_original_days;
  v_base := ROUND(v_daily_rate * v_used_days, 2);
  -- Mirrors the current application discount tiers: NPR 0 / 5,000 / 15,000 / 35,000.
  v_discount := LEAST(v_base, CASE WHEN v_used_days >= 30 THEN 35000 WHEN v_used_days >= 15 THEN 15000 WHEN v_used_days >= 7 THEN 5000 ELSE 0 END);
  v_total := GREATEST(0, v_base + COALESCE((b->>'service_fee')::numeric, 0) + COALESCE((b->>'tax_amount')::numeric, 0) - v_discount);

  EXECUTE format(
    'UPDATE public.%1$I AS t SET status = ''cancelled'', cancellation_date = $2, cancelled_at = NOW(),
       cancellation_reason = NULLIF(TRIM($3), ''''), used_days = $4,
       original_base_amount = COALESCE(t.original_base_amount, t.base_amount),
       original_discount_amount = COALESCE(t.original_discount_amount, t.discount_amount),
       original_total_amount = COALESCE(t.original_total_amount, t.total_amount),
       base_amount = $5, discount_amount = $6, total_amount = $7,
       remaining_amount = GREATEST(0, $7 - COALESCE(t.paid_amount, 0)),
       refund_due = GREATEST(0, COALESCE(t.paid_amount, 0) - $7),
       is_paid = COALESCE(t.paid_amount, 0) >= $7,
       payment_status = CASE WHEN COALESCE(t.paid_amount, 0) >= $7 THEN ''completed'' WHEN COALESCE(t.paid_amount, 0) > 0 THEN ''partial'' ELSE ''pending'' END,
       updated_at = NOW()
     WHERE t.id = $1 RETURNING to_jsonb(t)',
    v_base_table
  ) INTO b USING p_booking_id, p_cancellation_date, p_reason, v_used_days, v_base, v_discount, v_total;

  UPDATE public.booking_invoices SET invoice_data = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(
    invoice_data, '{payment,subtotal}', to_jsonb(v_base), true),
    '{payment,discount}', to_jsonb(v_discount), true),
    '{payment,grandTotal}', to_jsonb(v_total), true),
    '{payment,remarks}', to_jsonb(('Cancelled on ' || p_cancellation_date::text || ' after ' || v_used_days || ' rental day(s).')::text), true),
    '{lineItems,0,qty}', to_jsonb((v_used_days::text || ' Days')::text), true),
    '{lineItems,0,rate}', to_jsonb(v_daily_rate), true),
    updated_at = NOW()
  WHERE booking_id = p_booking_id;

  UPDATE public.invoices SET rental_duration = v_used_days, rental_charges = v_base,
    discount_amount = v_discount, subtotal = v_base, grand_total = v_total,
    outstanding_balance = GREATEST(0, v_total - COALESCE(amount_paid, 0)), updated_at = NOW()
  WHERE booking_id = p_booking_id;
  RETURN b;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_booking_prorated(UUID, DATE, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_booking_prorated(UUID, DATE, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking_prorated(UUID, DATE, TEXT) TO authenticated;

CREATE OR REPLACE VIEW public.vendor_monthly_payables AS
SELECT v.id AS vendor_id, v.name AS vendor_name,
       date_trunc('month', b.created_at)::date AS period_month,
       COUNT(b.id) AS booking_count,
       COALESCE(SUM(LEAST(COALESCE(b.paid_amount, 0), COALESCE(b.total_amount, 0))), 0)::numeric(12,2) AS customer_collected,
       COALESCE(SUM(LEAST(COALESCE(b.paid_amount, 0), COALESCE(b.total_amount, 0)) * vh.vendor_share_percent / 100), 0)::numeric(12,2) AS vendor_earned_on_collected,
       COALESCE(SUM(b.total_amount * vh.vendor_share_percent / 100), 0)::numeric(12,2) AS amount_due,
       COALESCE(MAX(s.amount), 0)::numeric(12,2) AS listed_amount,
       COALESCE(MAX(s.status), 'pending') AS settlement_status,
       MAX(s.paid_on) AS paid_on
FROM public.vendors v
JOIN public.vehicles vh ON vh.vendor_id = v.id AND vh.owner_type = 'vendor'
JOIN public.bookings b ON b.vehicle_id = vh.id AND b.status IN ('confirmed', 'active', 'completed', 'cancelled')
LEFT JOIN public.vendor_settlements s ON s.vendor_id = v.id AND s.period_month = date_trunc('month', b.created_at)::date
GROUP BY v.id, v.name, date_trunc('month', b.created_at)::date;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('vehicle-documents', 'vehicle-documents', true, 10485760, ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 10485760;

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_document_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_settlements ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Authenticated manage vendors" ON public.vendors FOR ALL TO authenticated USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated manage vehicle documents" ON public.vehicle_documents FOR ALL TO authenticated USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated manage document deliveries" ON public.booking_document_deliveries FOR ALL TO authenticated USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated manage vendor settlements" ON public.vendor_settlements FOR ALL TO authenticated USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated upload vehicle documents" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'vehicle-documents');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Public read vehicle documents" ON storage.objects FOR SELECT USING (bucket_id = 'vehicle-documents');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated update vehicle documents" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'vehicle-documents') WITH CHECK (bucket_id = 'vehicle-documents');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Authenticated delete vehicle documents" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'vehicle-documents');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Make newly added columns/functions visible to Supabase REST immediately.
NOTIFY pgrst, 'reload schema';
