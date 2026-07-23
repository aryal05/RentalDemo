# Invoice Email Implementation - Same Format as PDF

## Goal
Send invoices via email with the **exact same format** as the "Generate Bill" PDF, fully dynamic with company settings, terms, and booking details.

## Current Invoice Format
Your PDF invoice has:
- ✅ Company logo and branding (A.S. MOBILITY PVT. LTD.)
- ✅ Company details (address, phone, email, website)
- ✅ Invoice number and dates
- ✅ Customer details
- ✅ Vehicle details
- ✅ Rental period and breakdown
- ✅ Pricing breakdown (base, tax, discount, total)
- ✅ Payment status
- ✅ Terms & Conditions (15+ points)
- ✅ QR code for verification
- ✅ Professional styling

## Implementation Approach

### Option A: HTML Email Template (Recommended) ⭐
Create HTML version that matches PDF design exactly.

**Pros:**
- Works in all email clients
- No external dependencies
- Fast delivery
- Can be styled identically

**Cons:**
- Need to code HTML/CSS version
- Email clients have CSS limitations

### Option B: Attach PDF to Email
Generate PDF server-side and attach to email.

**Pros:**
- Exact same file as download
- No HTML coding needed

**Cons:**
- Larger email size
- Slower generation
- May be blocked by email filters
- Requires server-side PDF generation

**RECOMMENDATION: Use Option A with inline PDF link as fallback**

## Step-by-Step Implementation

### Step 1: Create Invoice Email Template

**File:** `src/lib/email-templates/invoice-template.ts`

```typescript
export function generateInvoiceHTML(data: {
  company: {
    name: string;
    tagline: string;
    address: string;
    website: string;
    email: string;
    phone: string;
    logo?: string;
  };
  invoice: {
    number: string;
    date: string;
    dueDate: string;
  };
  customer: {
    name: string;
    email: string;
    phone: string;
    address?: string;
  };
  vehicle: {
    name: string;
    brand: string;
    model: string;
    plateNumber: string;
  };
  rental: {
    startDate: string;
    endDate: string;
    days: number;
    pickupLocation: string;
    dropoffLocation: string;
  };
  pricing: {
    baseAmount: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
    paidAmount: number;
    remainingAmount: number;
  };
  terms: string[];
  qrCodeUrl?: string;
}) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${data.invoice.number}</title>
  <style>
    body { 
      font-family: Arial, sans-serif; 
      line-height: 1.6; 
      color: #333; 
      margin: 0; 
      padding: 0;
      background-color: #f5f5f5;
    }
    .container { 
      max-width: 800px; 
      margin: 20px auto; 
      background: white; 
      padding: 40px;
      box-shadow: 0 0 10px rgba(0,0,0,0.1);
    }
    .header { 
      border-bottom: 3px solid #1f7668; 
      padding-bottom: 20px; 
      margin-bottom: 30px;
      display: flex;
      justify-content: space-between;
      align-items: start;
    }
    .company-info h1 { 
      margin: 0; 
      color: #1f7668; 
      font-size: 28px;
    }
    .company-info .tagline { 
      color: #E58C4E; 
      font-weight: bold; 
      font-size: 14px;
      margin: 5px 0;
    }
    .invoice-title { 
      font-size: 24px; 
      font-weight: bold; 
      color: #E58C4E;
      text-align: right;
    }
    .info-section { 
      margin: 20px 0; 
    }
    .info-grid { 
      display: grid; 
      grid-template-columns: 1fr 1fr; 
      gap: 30px; 
      margin: 20px 0;
    }
    .info-box { 
      background: #f9f9f9; 
      padding: 15px; 
      border-left: 3px solid #1f7668;
    }
    .info-box h3 { 
      margin: 0 0 10px 0; 
      color: #1f7668; 
      font-size: 14px;
      text-transform: uppercase;
    }
    .info-box p { 
      margin: 5px 0; 
      font-size: 13px;
    }
    .table { 
      width: 100%; 
      border-collapse: collapse; 
      margin: 20px 0;
    }
    .table th { 
      background: #1f7668; 
      color: white; 
      padding: 12px; 
      text-align: left;
      font-size: 14px;
    }
    .table td { 
      padding: 12px; 
      border-bottom: 1px solid #ddd;
      font-size: 13px;
    }
    .table tr:hover { 
      background: #f5f5f5; 
    }
    .totals { 
      margin: 30px 0; 
      text-align: right;
    }
    .totals table { 
      margin-left: auto; 
      border-collapse: collapse;
    }
    .totals td { 
      padding: 8px 20px; 
      font-size: 14px;
    }
    .totals .total-row { 
      background: #1f7668; 
      color: white; 
      font-weight: bold;
      font-size: 16px;
    }
    .terms { 
      margin: 30px 0; 
      background: #f9f9f9; 
      padding: 20px;
      border-radius: 5px;
    }
    .terms h3 { 
      color: #1f7668; 
      margin: 0 0 15px 0;
    }
    .terms ol { 
      margin: 0; 
      padding-left: 20px;
    }
    .terms li { 
      margin: 8px 0; 
      font-size: 12px;
    }
    .footer { 
      margin-top: 40px; 
      padding-top: 20px; 
      border-top: 2px solid #ddd; 
      text-align: center; 
      color: #666;
      font-size: 12px;
    }
    .qr-code { 
      text-align: center; 
      margin: 20px 0;
    }
    .status-badge { 
      display: inline-block; 
      padding: 5px 15px; 
      border-radius: 20px; 
      font-size: 12px; 
      font-weight: bold;
    }
    .status-paid { 
      background: #d4edda; 
      color: #155724;
    }
    .status-pending { 
      background: #fff3cd; 
      color: #856404;
    }
    @media only screen and (max-width: 600px) {
      .container { padding: 20px; }
      .info-grid { grid-template-columns: 1fr; }
      .header { flex-direction: column; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-info">
        <h1>${data.company.name}</h1>
        <div class="tagline">${data.company.tagline}</div>
        <p style="margin: 10px 0 0 0; font-size: 12px; color: #666;">
          ${data.company.address}<br>
          ${data.company.phone} | ${data.company.email}<br>
          ${data.company.website}
        </p>
      </div>
      <div style="text-align: right;">
        <div class="invoice-title">INVOICE</div>
        <p style="margin: 10px 0 0 0; font-size: 13px;">
          <strong>Invoice #:</strong> ${data.invoice.number}<br>
          <strong>Date:</strong> ${data.invoice.date}<br>
          <strong>Due Date:</strong> ${data.invoice.dueDate}
        </p>
      </div>
    </div>

    <!-- Customer & Vehicle Info -->
    <div class="info-grid">
      <div class="info-box">
        <h3>Bill To</h3>
        <p><strong>${data.customer.name}</strong></p>
        <p>${data.customer.email}</p>
        <p>${data.customer.phone}</p>
        ${data.customer.address ? `<p>${data.customer.address}</p>` : ''}
      </div>
      <div class="info-box">
        <h3>Vehicle Details</h3>
        <p><strong>${data.vehicle.name}</strong></p>
        <p>${data.vehicle.brand} ${data.vehicle.model}</p>
        <p>Plate: ${data.vehicle.plateNumber}</p>
      </div>
    </div>

    <!-- Rental Details -->
    <div class="info-section">
      <h3 style="color: #1f7668; border-bottom: 2px solid #E58C4E; padding-bottom: 10px;">Rental Details</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Description</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Rental Period</strong></td>
            <td>${data.rental.startDate} to ${data.rental.endDate} (${data.rental.days} days)</td>
          </tr>
          <tr>
            <td><strong>Pickup Location</strong></td>
            <td>${data.rental.pickupLocation}</td>
          </tr>
          <tr>
            <td><strong>Dropoff Location</strong></td>
            <td>${data.rental.dropoffLocation}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pricing Breakdown -->
    <div class="totals">
      <table>
        <tr>
          <td>Base Amount:</td>
          <td style="text-align: right;"><strong>NPR ${data.pricing.baseAmount.toLocaleString()}</strong></td>
        </tr>
        ${data.pricing.taxAmount > 0 ? `
        <tr>
          <td>Tax:</td>
          <td style="text-align: right;">NPR ${data.pricing.taxAmount.toLocaleString()}</td>
        </tr>` : ''}
        ${data.pricing.discountAmount > 0 ? `
        <tr style="color: #28a745;">
          <td>Discount:</td>
          <td style="text-align: right;">- NPR ${data.pricing.discountAmount.toLocaleString()}</td>
        </tr>` : ''}
        <tr class="total-row">
          <td>Total Amount:</td>
          <td style="text-align: right;">NPR ${data.pricing.totalAmount.toLocaleString()}</td>
        </tr>
        <tr>
          <td>Paid Amount:</td>
          <td style="text-align: right; color: #28a745;"><strong>NPR ${data.pricing.paidAmount.toLocaleString()}</strong></td>
        </tr>
        ${data.pricing.remainingAmount > 0 ? `
        <tr style="background: #fff3cd;">
          <td><strong>Remaining Amount:</strong></td>
          <td style="text-align: right; color: #856404;"><strong>NPR ${data.pricing.remainingAmount.toLocaleString()}</strong></td>
        </tr>` : ''}
      </table>
      <div style="margin-top: 10px;">
        <span class="${data.pricing.remainingAmount > 0 ? 'status-pending' : 'status-paid'}">
          ${data.pricing.remainingAmount > 0 ? 'PAYMENT PENDING' : 'PAID IN FULL'}
        </span>
      </div>
    </div>

    <!-- Terms & Conditions -->
    <div class="terms">
      <h3>Terms & Conditions</h3>
      <ol>
        ${data.terms.map(term => `<li>${term}</li>`).join('')}
      </ol>
    </div>

    ${data.qrCodeUrl ? `
    <!-- QR Code -->
    <div class="qr-code">
      <p style="font-size: 12px; color: #666; margin-bottom: 10px;">Scan to verify this invoice</p>
      <img src="${data.qrCodeUrl}" alt="QR Code" style="width: 120px; height: 120px;">
    </div>` : ''}

    <!-- Footer -->
    <div class="footer">
      <p><strong>Thank you for choosing ${data.company.name}!</strong></p>
      <p>If you have any questions, contact us at ${data.company.email} or ${data.company.phone}</p>
      <p style="margin-top: 20px; font-size: 10px; color: #999;">
        This is a computer-generated invoice. No signature required.<br>
        Generated on ${new Date().toLocaleString()}
      </p>
    </div>
  </div>
</body>
</html>
  `;
}
```

### Step 2: Create Email API Route

**File:** `src/app/api/emails/send-invoice/route.ts`

```typescript
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import { generateInvoiceHTML } from '@/lib/email-templates/invoice-template';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: Request) {
  try {
    const { bookingId } = await request.json();

    // Fetch booking with all related data
    const { data: booking, error } = await supabase
      .from('bookings')
      .select('*, vehicles(*)')
      .eq('id', bookingId)
      .single();

    if (error || !booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    // Fetch company settings
    const { data: settings } = await supabase
      .from('app_settings')
      .select('*');

    const settingsMap: Record<string, string> = {};
    settings?.forEach((s: any) => {
      settingsMap[s.key] = s.value;
    });

    // Parse terms
    let terms: string[] = [];
    try {
      terms = JSON.parse(settingsMap.terms_conditions || '[]');
    } catch {
      terms = (settingsMap.terms_conditions || '').split('\n').filter(Boolean);
    }

    // Generate invoice data
    const days = Math.max(1, Math.ceil((new Date(booking.end_date).getTime() - new Date(booking.start_date).getTime()) / 86400000) + 1);
    
    const invoiceData = {
      company: {
        name: settingsMap.company_name || 'A.S. MOBILITY PVT. LTD.',
        tagline: settingsMap.company_tagline || 'DRIVE | RENT | TRUST',
        address: settingsMap.company_address || 'Banasthali, Kathmandu, Nepal',
        website: settingsMap.company_website || 'www.asselfdrive.com',
        email: settingsMap.company_email || 'info@asselfdrive.com',
        phone: settingsMap.company_phone || '+977 970-452-0781',
      },
      invoice: {
        number: booking.booking_code || booking.id.slice(0, 8),
        date: new Date(booking.created_at).toLocaleDateString(),
        dueDate: booking.end_date,
      },
      customer: {
        name: booking.customer_name || 'Customer',
        email: booking.customer_email || '',
        phone: booking.customer_phone || '',
      },
      vehicle: {
        name: booking.vehicles?.name || 'Vehicle',
        brand: booking.vehicles?.brand || '',
        model: booking.vehicles?.model || '',
        plateNumber: booking.vehicles?.vehicle_number || '',
      },
      rental: {
        startDate: booking.start_date,
        endDate: booking.end_date,
        days,
        pickupLocation: booking.pickup_location || 'Banasthali, Kathmandu',
        dropoffLocation: booking.dropoff_location || booking.pickup_location || 'Same as pickup',
      },
      pricing: {
        baseAmount: Number(booking.base_amount || 0),
        taxAmount: Number(booking.tax_amount || 0),
        discountAmount: Number(booking.discount_amount || 0),
        totalAmount: Number(booking.total_amount || 0),
        paidAmount: Number(booking.paid_amount || 0),
        remainingAmount: Number(booking.remaining_amount || (Number(booking.total_amount || 0) - Number(booking.paid_amount || 0))),
      },
      terms,
    };

    // Generate HTML
    const html = generateInvoiceHTML(invoiceData);

    // Send email
    const { data: emailData, error: emailError } = await resend.emails.send({
      from: `${invoiceData.company.name} <bookings@selfcarrental.com>`,
      to: booking.customer_email,
      subject: `Invoice ${invoiceData.invoice.number} - ${invoiceData.company.name}`,
      html,
    });

    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: emailData });
  } catch (error) {
    console.error('Error sending invoice:', error);
    return NextResponse.json({ error: 'Failed to send invoice' }, { status: 500 });
  }
}
```

### Step 3: Update Booking Page to Use New API

**In:** `src/app/admin/bookings/page.tsx`

Find the "Send Invoice" button handler and update it:

```typescript
// Around line 1130-1180
<button onClick={async () => {
  if (!b.customer_email) {
    toast.error('No email address for this customer');
    return;
  }
  
  try {
    toast.info('Sending invoice email...');
    
    const response = await fetch('/api/emails/send-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: b.id }),
    });
    
    const result = await response.json();
    
    if (result.success) {
      toast.success(`Invoice sent to ${b.customer_email}`);
    } else {
      toast.error('Failed to send invoice email');
    }
  } catch (error) {
    toast.error('Error sending invoice');
  }
}} className="inline-flex items-center gap-1 rounded-xl border border-purple-300 bg-purple-50 px-3 py-2 text-sm font-semibold text-purple-700 transition hover:bg-purple-100">
  <span className="material-symbols-outlined text-[16px]">mail</span> Send Invoice
</button>
```

## Setup Requirements

### 1. Install Email Service (Resend)

```bash
npm install resend
```

### 2. Get Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Verify your domain (or use test mode)
3. Get API key

### 3. Add Environment Variable

**In `.env.local`:**
```
RESEND_API_KEY=re_xxxxxxxxxxxxx
```

### 4. Verify Domain (Production)

For production, you need to verify your email domain:
- Add DNS records provided by Resend
- This allows sending from `@selfcarrental.com`

## Testing

### Test Email Template Locally

Create a test file to preview HTML:

```typescript
// test-invoice-email.ts
import { generateInvoiceHTML } from './src/lib/email-templates/invoice-template';
import fs from 'fs';

const testData = {
  // ... sample data
};

const html = generateInvoiceHTML(testData);
fs.writeFileSync('test-invoice.html', html);
console.log('Test invoice saved to test-invoice.html');
```

Run: `ts-node test-invoice-email.ts`  
Open: `test-invoice.html` in browser

## Files to Create

1. ✅ `src/lib/email-templates/invoice-template.ts` - HTML template generator
2. ✅ `src/app/api/emails/send-invoice/route.ts` - API endpoint
3. ✅ Update `src/app/admin/bookings/page.tsx` - Connect button to API

## Estimated Time

- Email template creation: 2-3 hours
- API route setup: 1 hour  
- Testing & refinement: 1-2 hours
- **Total: 4-6 hours**

## Benefits

✅ Professional invoice emails matching PDF format  
✅ Fully dynamic with company settings  
✅ Mobile responsive  
✅ Works in all email clients  
✅ Fast delivery  
✅ No attachments needed

## Next Steps

1. Set up Resend account
2. Create email template file
3. Create API route
4. Update button handler
5. Test with real booking

## Status

📋 **Ready to implement** - Full code provided above!

Would you like me to start implementing this now?
