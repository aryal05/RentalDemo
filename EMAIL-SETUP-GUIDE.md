# Email System Setup Guide

This guide explains how to set up and configure the automated email notification system for your car rental application.

## Overview

The email system uses **Resend** (a modern email API service) to send:
1. **Booking Confirmed** - Sent when admin confirms the booking (automatic)
2. **Before Trip Reminder** - Sent 1-3 days before pickup (via cron job)
3. **After Trip** - Sent when booking is marked as completed (automatic)
4. **Manual Resend** - Admin can manually resend emails from admin panel

## Setup Steps

### 1. Get Resend API Key

1. Go to [https://resend.com](https://resend.com)
2. Sign up for a free account (3000 emails/day on free tier)
3. Navigate to API Keys section
4. Create a new API key
5. Copy the API key

### 2. Verify Your Domain

1. In Resend dashboard, go to "Domains"
2. Add your domain (e.g., `yourdomain.com`)
3. Add the DNS records provided by Resend to your domain's DNS settings
4. Wait for domain verification (usually takes a few minutes to hours)

**Alternative**: Use Resend's free `@resend.dev` domain for testing (not recommended for production)

### 3. Configure Environment Variables

Add these to your `.env.local` file (or Vercel environment variables):

```env
# Resend API Key
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Sender email (must be verified in Resend)
RESEND_FROM_EMAIL=noreply@yourdomain.com

# Cron secret for protecting scheduled endpoints
CRON_SECRET=generate-a-random-secret-string-here
```

### 4. Set Up Cron Job for Trip Reminders

The trip reminder emails are sent via a cron job endpoint. You need to set up a scheduled task to call this endpoint daily.

#### Option A: Vercel Cron Jobs (Recommended for Vercel deployments)

1. Create a `vercel.json` file in your project root:

```json
{
  "crons": [
    {
      "path": "/api/cron/send-trip-reminders",
      "schedule": "0 9 * * *"
    }
  ]
}
```

2. This will run the job daily at 9 AM UTC

#### Option B: External Cron Service

Use services like:
- [Cron-job.org](https://cron-job.org) (free)
- [EasyCron](https://www.easycron.com)
- GitHub Actions

Set up a GET request to:
```
https://your-domain.com/api/cron/send-trip-reminders
```

With header:
```
Authorization: Bearer YOUR_CRON_SECRET
```

## Email Templates

All email templates are located in `src/services/email.service.ts`:

- `getBookingConfirmedEmail()` - Booking confirmed template (sent when admin confirms)
- `getBeforeTripReminderEmail()` - Trip reminder template (sent via cron job)
- `getAfterTripEmail()` - After trip template (sent when booking completed)
- `getBookingConfirmationEmail()` - Available for manual resend

You can customize these templates to match your branding.

## Manual Email Resend

Admins can manually resend emails from the admin panel:

1. Go to Admin → Bookings
2. Click on a booking to view details
3. Click the "Resend Email" button
4. The system will send the appropriate email based on booking status:
   - If status is "confirmed" → Booking Confirmed email
   - Otherwise → Booking Received email

## Testing

### Test Email Sending

1. Add your email to a test booking
2. Submit the booking
3. Check your inbox for the "Booking Received" email
4. In admin panel, confirm the booking
5. Check for "Booking Confirmed" email

### Test Cron Job

Manually trigger the cron endpoint:
```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.com/api/cron/send-trip-reminders
```

## Troubleshooting

### Emails not sending

1. Check if `RESEND_API_KEY` is set correctly
2. Verify your domain is verified in Resend
3. Check browser console/server logs for errors
4. Ensure customer email is valid in the booking

### Cron job not working

1. Verify `CRON_SECRET` is set
2. Check cron service logs
3. Manually test the endpoint
4. Ensure the endpoint is accessible

### Domain verification failed

1. Check DNS records are added correctly
2. Wait for DNS propagation (can take up to 48 hours)
3. Use a DNS checker tool to verify records

## Features Implemented

✅ Automatic email on booking creation
✅ Automatic email on admin confirmation
✅ Automatic email on booking completion
✅ Manual resend button in admin panel
✅ Trip reminder cron job endpoint
✅ Beautiful HTML email templates
✅ Error handling (email failures don't block bookings)

## Future Enhancements

- Add SMS notifications
- Add WhatsApp notifications
- Email personalization with customer name
- Attachment of booking confirmation PDF
- Multi-language support for emails
