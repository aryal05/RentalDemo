# Rental OS

Rental OS is a responsive, admin-only vehicle rental management system built with Next.js 14, TypeScript, Tailwind CSS, and Chart.js.

This repository is configured as a standalone demo. It uses seeded local data and browser localStorage, so it does not require Supabase, Cloudinary, Resend, or any database credentials.

## Included admin modules

- Dashboard and analytics
- Bookings and customers
- Fleet and vehicle management
- Drivers, inspections, and maintenance
- Invoices, payments, expenses, and billing
- Reports, reviews, notifications, pricing, vendors, settings, and audit logs

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000/admin](http://localhost:3000/admin).

The application opens directly at the admin dashboard with demo data. Changes made in forms are stored in the browser for the current demo environment.

## Production verification

```bash
npm run build
npm run start
```

## Deploy to Vercel

Import this repository into Vercel. Vercel automatically detects the Next.js framework.

- Framework preset: Next.js
- Build command: `npm run build`
- Install command: `npm install`
- Output directory: leave the default
- Environment variables: none required

The local `/api/send-email` endpoint is a static-demo simulator used by admin actions. It does not send external email or require secrets.
