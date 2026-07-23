# Email System Implementation Plan

## Overview
Implement comprehensive email system for booking notifications and invoices.

## Features Required

### 1. Automatic Emails (Trigger-Based)
- ✉️ **Booking Confirmed** - Sent immediately after booking created
- ✉️ **Trip Starting Soon** - Sent 24 hours before pickup time  
- ✉️ **Trip Started** - Sent when status changes to 'in_progress'
- ✉️ **Trip Completed** - Sent when status changes to 'completed'
- ✉️ **Invoice Email** - Sent when invoice is generated

### 2. Manual Email Buttons (Admin Booking Detail Page)
- 📧 **Send Booking Confirmation** button
- 📧 **Send Trip Reminder** button
- 📧 **Send Invoice** button (with formatted invoice attached/embedded)

### 3. Current Issue
- ❌ "No email address for this customer" error
- ✅ **FIXED**: Now pulls email from `user_profiles` when available

## Implementation Steps

### Step 1: Fix Customer Email Display ✅ DONE
**File:** `src/app/admin/bookings/page.tsx`

**Changes Made:**
1. Added `user_profiles` join to booking fetch:
   ```typescript
   .select('*, vehicles(...), user_profiles(full_name, email, phone)')
   ```

2. Updated detail view to prefer `user_profiles` data:
   ```typescript
   const custEmail = b.user_profiles?.email || b.customer_email || '-';
   const custPhone = b.user_profiles?.phone || b.customer_phone || '-';
   const custName = b.user_profiles?.full_name || b.customer_name || 'N/A';
   ```

**Result:** Customer email now shows correctly in booking detail!

### Step 2: Create Email API Routes 📋 TODO

**Files to Create:**
- `src/app/api/emails/booking-confirmation/route.ts`
- `src/app/api/emails/trip-reminder/route.ts`
- `src/app/api/emails/trip-started/route.ts`
- `src/app/api/emails/trip-completed/route.ts`
- `src/app/api/emails/send-invoice/route.ts`

**Email Service Provider Options:**
- **Resend** (recommended - simple, modern)
- **SendGrid** (popular, reliable)
- **Nodemailer** (self-hosted SMTP)
- **AWS SES** (if using AWS)

### Step 3: Create Email Templates 📋 TODO

**Template Files:**
- `src/lib/email-templates/booking-confirmation.tsx`
- `src/lib/email-templates/trip-reminder.tsx`
- `src/lib/email-templates/trip-started.tsx`
- `src/lib/email-templates/trip-completed.tsx`
- `src/lib/email-templates/invoice.tsx`

**Template Features:**
- Company branding (logo, colors)
- Booking details (dates, vehicle, customer info)
- Action buttons (view booking, contact support)
- Professional HTML layout
- Mobile responsive

### Step 4: Add Manual Email Buttons 📋 TODO

**Location:** Booking detail panel (around line 1070-1180)

**Buttons to Add:**
```typescript
// Send Booking Confirmation
<button onClick={() => sendEmail('booking-confirmation', b)}>
  <span className="material-symbols-outlined">mail</span>
  Send Booking Confirmation
</button>

// Send Trip Reminder
<button onClick={() => sendEmail('trip-reminder', b)}>
  <span className="material-symbols-outlined">schedule_send</span>
  Send Trip Reminder
</button>

// Send Invoice (existing, needs update)
<button onClick={() => sendInvoiceEmail(b)}>
  <span className="material-symbols-outlined">receipt</span>
  Send Invoice
</button>
```

### Step 5: Implement Automatic Email Triggers 📋 TODO

**Option A: Database Triggers + Edge Functions (Recommended)**
- Supabase Edge Functions listen for booking status changes
- Automatically send emails based on status
- No app code changes needed

**Option B: App-Side Triggers**
- Update `handleBookingUpdate` function
- Check status changes and send emails
- Simpler but less reliable

**Status Transitions:**
```
pending → confirmed: Send booking confirmation
pending → cancelled: (optional) Send cancellation email
confirmed → in_progress: Send trip started email
in_progress → completed: Send trip completed email + invoice
```

### Step 6: Schedule Reminder Emails 📋 TODO

**For "Trip Starting Soon" (24hrs before pickup):**

**Option A: Cron Job + Supabase Edge Function**
- Run daily cron job
- Check bookings starting tomorrow
- Send reminder emails

**Option B: Database Scheduled Job**
- Postgres pg_cron extension
- Schedule SQL function to find upcoming bookings
- Call Edge Function to send emails

### Step 7: Track Email Sends 📋 TODO

**Add Column to Bookings Table:**
```sql
ALTER TABLE bookings 
  ADD COLUMN IF NOT EXISTS trip_emails_sent JSONB DEFAULT '{}'::jsonb;
```

**Track which emails have been sent:**
```json
{
  "booking_confirmation": "2026-01-15T10:30:00Z",
  "trip_reminder": "2026-01-16T10:00:00Z",
  "trip_started": "2026-01-17T09:00:00Z",
  "trip_completed": "2026-01-20T18:00:00Z",
  "invoice": "2026-01-20T18:05:00Z"
}
```

## Quick Start Implementation

### Minimal Working Solution (1-2 hours)

1. **Install Email Service:**
   ```bash
   npm install resend
   ```

2. **Get API Key:**
   - Sign up at [resend.com](https://resend.com)
   - Get API key
   - Add to `.env.local`:
     ```
     RESEND_API_KEY=re_xxxxx
     ```

3. **Create Basic Email API:**
   ```typescript
   // src/app/api/emails/send/route.ts
   import { Resend } from 'resend';
   import { NextResponse } from 'next/server';

   const resend = new Resend(process.env.RESEND_API_KEY);

   export async function POST(request: Request) {
     const { to, subject, html } = await request.json();
     
     const { data, error } = await resend.emails.send({
       from: 'RS Self Drive <bookings@selfcarrental.com>',
       to,
       subject,
       html,
     });

     if (error) {
       return NextResponse.json({ error }, { status: 500 });
     }

     return NextResponse.json({ success: true, data });
   }
   ```

4. **Update Manual Send Buttons:**
   ```typescript
   const sendEmail = async (type: string, booking: any) => {
     const email = booking.user_profiles?.email || booking.customer_email;
     if (!email) {
       toast.error('No email address for this customer');
       return;
     }

     try {
       const response = await fetch('/api/emails/send', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({
           to: email,
           subject: `Booking ${booking.booking_code} - ${type}`,
           html: `<h1>Your Booking Details</h1><p>Booking ID: ${booking.booking_code}</p>`,
         }),
       });

       if (response.ok) {
         toast.success(`Email sent to ${email}`);
       } else {
         toast.error('Failed to send email');
       }
     } catch (error) {
       toast.error('Error sending email');
     }
   };
   ```

## Current Status

✅ **Step 1 Complete**: Customer email display fixed  
📋 **Steps 2-7**: Need implementation

## Next Steps

1. Choose email service provider (Resend recommended)
2. Set up email templates
3. Create API routes
4. Add manual email buttons
5. Implement automatic triggers
6. Test all email flows

## Files Modified

- ✅ `src/app/admin/bookings/page.tsx` - Fixed customer email display

## Files to Create

- `src/app/api/emails/send/route.ts`
- `src/lib/email-templates/*.tsx`
- `supabase/functions/send-booking-emails/` (for auto emails)

## Estimated Time

- **Basic manual emails**: 2-4 hours
- **Email templates**: 4-6 hours
- **Automatic triggers**: 6-8 hours
- **Full system**: 12-18 hours

## Priority

1. ✅ Fix email display (DONE!)
2. 🔴 Manual email buttons (HIGH - quick win)
3. 🟡 Email templates (MEDIUM - improves UX)
4. 🟢 Automatic emails (LOW - nice to have)

## Notes

- Invoice emails should include formatted invoice as HTML (not attachment)
- All emails should be mobile responsive
- Include unsubscribe link if sending marketing emails
- Test emails with different email clients (Gmail, Outlook, Apple Mail)
