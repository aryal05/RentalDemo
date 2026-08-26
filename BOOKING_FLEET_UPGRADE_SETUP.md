# Booking cancellation, vendor fleet, and document setup

## Deploy the database migration

Run `supabase/booking_cancellation_vendor_documents.sql` in the Supabase SQL editor before deploying the application. It adds:

- atomic booking cancellation and prorated billing;
- original-amount audit fields and refund-due tracking;
- vendors, vehicle ownership, and vendor settlement records;
- bluebook/insurance document metadata and storage;
- booking document email-delivery history.

Existing vehicles are treated as admin/self-owned. Edit a vehicle to assign it to a vendor and set that vendor's revenue share.

## Server environment

Set `SUPABASE_SERVICE_ROLE_KEY` only in the server/deployment environment. The email API uses it to read vehicle documents and the customer agreement and to save delivery history. Never expose this key with a `NEXT_PUBLIC_` prefix.

Existing email variables are still required:

```text
RESEND_API_KEY=...
RESEND_FROM_EMAIL=...
CRON_SECRET=...
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

The existing Vercel cron runs `/api/cron/auto-trip-emails` daily at 02:00 UTC (07:45 Nepal time). On the trip start date it sends the trip-start email with the vehicle's uploaded documents and the customer's agreement. Original PDF/JPG/PNG/WebP formats and filenames are preserved, and delivery attempts are recorded with the `trip_start` event.

## Accounting behavior

- Rental days are inclusive. Cancellation on the third booked date charges three days.
- The daily rate is derived from the original rental base amount and original duration.
- Duration discount is recalculated using the application's current 7/15/30-day tiers.
- The final total, remaining amount, refund due, saved bill, accounting invoice, dashboard revenue, fleet report, and vendor payable are updated from the same cancellation transaction.
- A cancelled booking remains in revenue/reporting because the consumed rental days remain billable.
- Vendor payable is `final booking total x vehicle vendor share percent` and can be marked paid once per vendor/month.

## Quick acceptance test

1. Add a vendor-owned vehicle with a 60% share and upload one bluebook and one insurance file.
2. Create and confirm a five-day booking. Confirmation should not send confidential vehicle documents.
3. On the start date, run the scheduled endpoint and verify the customer receives the bluebook, insurance, other vehicle documents, and agreement in their original formats. Inspect `booking_document_deliveries` for `delivery_event = 'trip_start'`.
4. Cancel the booking on day three. Verify `used_days = 3`, the bill shows three days, and any excess payment appears as refund due.
5. Open Bookings and Reports. Verify billed, collected, remaining, and refund amounts use the adjusted final bill and respond to the selected report period.
6. Open Reports -> Vendor Payments. Verify 60% of the final prorated amount is listed, export the PDF, and mark the settlement paid.
