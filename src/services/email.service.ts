import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';

// Lazy initialization of Resend client to handle missing API key
let resendClient: Resend | null = null;

const getResendClient = () => {
  if (!resendClient && process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
};

// Default sender email (you need to verify this domain in Resend)
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@yourdomain.com';

// Fetch company settings from database
async function getCompanySettings() {
  try {
    const { data: appSettings } = await supabase
      .from('app_settings')
      .select('*');

    if (appSettings && appSettings.length > 0) {
      const settingsMap: Record<string, string> = {};
      appSettings.forEach((s: any) => {
        settingsMap[s.key] = s.value;
      });

      return {
        company_name: settingsMap.company_name || 'A.S. MOBILITY PVT. LTD.',
        tagline: settingsMap.company_tagline || 'DRIVE | RENT | TRUST',
        address: settingsMap.company_address || 'Banasthali, Kathmandu, Nepal',
        website: settingsMap.company_website || 'www.asselfdrive.com',
        email: settingsMap.company_email || 'info@asselfdrive.com',
        phone: settingsMap.company_phone || '+977 970-452-0781',
      };
    }
  } catch (error) {
    console.error('Failed to fetch company settings:', error);
  }

  // Return default values if fetch fails
  return {
    company_name: 'A.S. MOBILITY PVT. LTD.',
    tagline: 'DRIVE | RENT | TRUST',
    address: 'Banasthali, Kathmandu, Nepal',
    website: 'www.asselfdrive.com',
    email: 'info@asselfdrive.com',
    phone: '+977 970-452-0781',
  };
}

export interface EmailData {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: EmailData) {
  const client = getResendClient();
  
  console.log('📧 Email sending attempt:', { to, from: FROM_EMAIL, subject });
  
  if (!client) {
    console.warn('❌ RESEND_API_KEY not configured. Email sending skipped.');
    return { success: false, error: 'API key not configured' };
  }

  try {
    const result = await client.emails.send({
      from: FROM_EMAIL,
      to,
      subject,
      html,
    });
    console.log('✅ Email sent successfully:', result);
    return { success: true, data: result };
  } catch (error) {
    console.error('❌ Failed to send email:', error);
    return { success: false, error };
  }
}

// Email Templates
export function getBookingConfirmationEmail(booking: any, vehicle: any) {
  const startDate = new Date(booking.start_date).toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });
  const endDate = new Date(booking.end_date).toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal = discountAmount > 0 ? baseAmount - discountAmount : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);

  return {
    subject: `Booking Received - ${vehicle.name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Booking Received</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c766e; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .total { font-size: 24px; font-weight: bold; color: #2c766e; text-align: center; margin: 20px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .status { display: inline-block; padding: 5px 15px; border-radius: 20px; font-size: 14px; font-weight: bold; }
          .status-pending { background: #fff3cd; color: #856404; }
          .payment-summary { background: #f0f8f0; padding: 15px; border-radius: 8px; margin-top: 15px; }
          .payment-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
          .discount-row { color: #dc2626; }
          .total-row { font-weight: bold; font-size: 16px; border-top: 1px solid #ccc; padding-top: 10px; margin-top: 5px; }
          .remaining-row { color: ${remainingAmount > 0 ? '#dc2626' : '#16a34a'}; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Booking Received</h1>
            <p>We've received your booking request</p>
          </div>
          <div class="content">
            <p>Dear ${booking.customer_name},</p>
            <p>Thank you for choosing our car rental service. We have received your booking request and it is currently being reviewed by our team.</p>
            
            <div class="booking-details">
              <h3>Booking Details</h3>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code || 'Pending'}</span>
              </div>
              <div class="detail-row">
                <span><strong>Vehicle:</strong></span>
                <span>${vehicle.name}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Date:</strong></span>
                <span>${startDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Return Date:</strong></span>
                <span>${endDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Time:</strong></span>
                <span>${booking.pickup_time || '10:00'}</span>
              </div>
              <div class="detail-row">
                <span><strong>Status:</strong></span>
                <span class="status status-pending">Pending Confirmation</span>
              </div>
              
              <div class="payment-summary">
                <h4 style="margin: 0 0 10px 0;">Payment Summary</h4>
                <div class="payment-row">
                  <span>Subtotal:</span>
                  <span>NPR ${baseAmount.toLocaleString()}</span>
                </div>
                ${discountAmount > 0 ? `
                <div class="payment-row discount-row">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${paidAmount > 0 ? `
                <div class="payment-row" style="color: #16a34a;">
                  <span>Paid Amount:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row remaining-row">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>
            
            <p><strong>What happens next?</strong></p>
            <ul>
              <li>Our team will review your booking within 24 hours</li>
              <li>You will receive a confirmation email once your booking is approved</li>
              <li>You can track your booking status in your account</li>
            </ul>
            
            <p>If you have any questions, please contact us.</p>
            
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Self Car Rental. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  };
}

export async function getBookingConfirmedEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const startDate = new Date(booking.start_date).toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });
  const endDate = new Date(booking.end_date).toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal = discountAmount > 0 ? baseAmount - discountAmount : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);
  const paymentStatus = paidAmount >= grandTotal ? 'Paid' : (paidAmount > 0 ? 'Partial' : 'Unpaid');

  return {
    subject: `Booking Confirmed - ${vehicle.name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Booking Confirmed</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c766e; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .status { display: inline-block; padding: 5px 15px; border-radius: 20px; font-size: 14px; font-weight: bold; }
          .status-confirmed { background: #d4edda; color: #155724; }
          .status-paid { background: #d4edda; color: #155724; }
          .status-partial { background: #fff3cd; color: #856404; }
          .status-unpaid { background: #f8d7da; color: #721c24; }
          .company-info { background: #f0f8f0; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 13px; }
          .company-info p { margin: 5px 0; }
          .payment-summary { background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid #e9ecef; }
          .payment-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
          .discount-row { color: #dc2626; }
          .total-row { font-weight: bold; font-size: 16px; border-top: 1px solid #ccc; padding-top: 10px; margin-top: 5px; color: #2c766e; }
          .paid-row { color: #16a34a; }
          .remaining-row { color: ${remainingAmount > 0 ? '#dc2626' : '#16a34a'}; font-weight: bold; font-size: 15px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Booking Confirmed! 🎉</h1>
            <p>Your reservation has been approved</p>
          </div>
          <div class="content">
            <p>Dear ${booking.customer_name},</p>
            <p>Great news! Your booking has been confirmed and your vehicle is reserved for you.</p>
            
            <div class="booking-details">
              <h3>Booking Details</h3>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code}</span>
              </div>
              <div class="detail-row">
                <span><strong>Vehicle:</strong></span>
                <span>${vehicle.name}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Date:</strong></span>
                <span>${startDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Return Date:</strong></span>
                <span>${endDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Time:</strong></span>
                <span>${booking.pickup_time || '10:00'}</span>
              </div>
              <div class="detail-row">
                <span><strong>Status:</strong></span>
                <span class="status status-confirmed">Confirmed</span>
              </div>
              
              <div class="payment-summary">
                <h4 style="margin: 0 0 10px 0;">💰 Payment Summary</h4>
                <div class="payment-row">
                  <span>Subtotal:</span>
                  <span>NPR ${baseAmount.toLocaleString()}</span>
                </div>
                ${discountAmount > 0 ? `
                <div class="payment-row discount-row">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${paidAmount > 0 ? `
                <div class="payment-row paid-row">
                  <span>Paid Amount:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row remaining-row">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                <div class="payment-row" style="margin-top: 8px;">
                  <span>Payment Status:</span>
                  <span class="status status-${paymentStatus.toLowerCase()}">${paymentStatus}</span>
                </div>
                ${remainingAmount === 0 ? `
                <p style="text-align: center; color: #16a34a; font-weight: bold; margin-top: 10px;">✅ Fully Paid - Thank you!</p>
                ` : ''}
              </div>
            </div>
            
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>Please bring a valid driving license and ID proof at pickup</li>
              <li>Arrive at the pickup location at least 15 minutes early</li>
              <li>Contact us if you need to modify or cancel your booking</li>
              ${remainingAmount > 0 ? `<li style="color: #dc2626;"><strong>Please pay the remaining balance of NPR ${remainingAmount.toLocaleString()} before or at pickup</strong></li>` : ''}
            </ul>
            
            <p>We look forward to serving you!</p>
            
            <div class="company-info">
              <h3><strong>${company.company_name}</strong></h3>
              <p><strong>${company.tagline}</strong></p>
              <p>📍 ${company.address}</p>
              <p>📧 ${company.email}</p>
              <p>📞 ${company.phone}</p>
              <p>🌐 ${company.website}</p>
            </div>
            
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} ${company.company_name}. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  };
}

export async function getBeforeTripReminderEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const startDate = new Date(booking.start_date).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  const daysUntilTrip = Math.ceil((new Date(booking.start_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal = discountAmount > 0 ? baseAmount - discountAmount : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);

  return {
    subject: `Trip Reminder - ${vehicle.name} in ${daysUntilTrip} days`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Trip Reminder</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #e5944e; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .countdown { font-size: 36px; font-weight: bold; color: #e5944e; text-align: center; margin: 20px 0; }
          .company-info { background: #f0f8f0; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 13px; }
          .company-info p { margin: 5px 0; }
          .payment-alert { background: ${remainingAmount > 0 ? '#fee2e2' : '#d1fae5'}; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid ${remainingAmount > 0 ? '#fca5a5' : '#6ee7b7'}; }
          .payment-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Upcoming Trip Reminder</h1>
            <p>Your rental starts soon!</p>
          </div>
          <div class="content">
            <p>Dear ${booking.customer_name},</p>
            <p>This is a friendly reminder that your car rental is coming up in <strong>${daysUntilTrip} days</strong>.</p>
            
            <div class="countdown">
              ${daysUntilTrip} Days to Go
            </div>
            
            <div class="booking-details">
              <h3>Your Booking</h3>
              <div class="detail-row">
                <span><strong>Vehicle:</strong></span>
                <span>${vehicle.name}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Date:</strong></span>
                <span>${startDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Pickup Time:</strong></span>
                <span>${booking.pickup_time || '10:00'}</span>
              </div>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code}</span>
              </div>
              
              <div class="payment-alert">
                <h4 style="margin: 0 0 10px 0;">${remainingAmount > 0 ? '⚠️ Payment Reminder' : '✅ Payment Complete'}</h4>
                <div class="payment-row">
                  <span>Total Amount:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${paidAmount > 0 ? `
                <div class="payment-row" style="color: #16a34a;">
                  <span>Already Paid:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row" style="font-weight: bold; color: ${remainingAmount > 0 ? '#dc2626' : '#16a34a'};">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                ${remainingAmount > 0 ? `
                <p style="margin-top: 10px; font-size: 13px; color: #991b1b;">
                  <strong>Please ensure the remaining balance is paid before pickup.</strong>
                </p>
                ` : `
                <p style="margin-top: 10px; font-size: 13px; color: #166534;">
                  <strong>Thank you! Your payment is complete.</strong>
                </p>
                `}
              </div>
            </div>
            
            <p><strong>Don't forget:</strong></p>
            <ul>
              <li>Bring your valid driving license</li>
              <li>Bring a government-issued ID</li>
              <li>Arrive at the pickup location on time</li>
              <li>Review the pickup location details</li>
              ${remainingAmount > 0 ? `<li style="color: #dc2626;"><strong>Pay the remaining NPR ${remainingAmount.toLocaleString()} at pickup</strong></li>` : ''}
            </ul>
            
            <p>If you need to make any changes to your booking, please contact us as soon as possible.</p>
            
            <p>Thank you for choosing <strong>A S Self Drive</strong>!</p>
            
            <div class="company-info">
              <h3><strong>${company.company_name}</strong></h3>
              <p><strong>${company.tagline}</strong></p>
              <p>📍 ${company.address}</p>
              <p>📧 ${company.email}</p>
              <p>📞 ${company.phone}</p>
              <p>🌐 ${company.website}</p>
            </div>
            
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} ${company.company_name}. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  };
}

export async function getAfterTripEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const endDate = new Date(booking.end_date).toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal = discountAmount > 0 ? baseAmount - discountAmount : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);

  return {
    subject: `Thank You for Choosing Us - ${vehicle.name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Thank You</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c766e; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .company-info { background: #f0f8f0; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 13px; }
          .company-info p { margin: 5px 0; }
          .thank-you { font-size: 28px; font-weight: bold; color: #2c766e; text-align: center; margin: 20px 0; }
          .payment-summary { background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid #e9ecef; }
          .payment-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
          .total-row { font-weight: bold; border-top: 1px solid #ccc; padding-top: 10px; margin-top: 5px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Thank You! 🙏</h1>
            <p>We hope you enjoyed your trip</p>
          </div>
          <div class="content">
            <p>Dear ${booking.customer_name},</p>
            <p>Thank you for choosing <strong>A S Self Drive</strong> for your recent trip. We hope you had a wonderful experience with our service.</p>
            
            <div class="thank-you">
              Trip Completed ✅
            </div>
            
            <div class="booking-details">
              <h3>Trip Summary</h3>
              <div class="detail-row">
                <span><strong>Vehicle:</strong></span>
                <span>${vehicle.name}</span>
              </div>
              <div class="detail-row">
                <span><strong>Return Date:</strong></span>
                <span>${endDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code}</span>
              </div>
              
              <div class="payment-summary">
                <h4 style="margin: 0 0 10px 0;">💰 Payment Summary</h4>
                <div class="payment-row">
                  <span>Subtotal:</span>
                  <span>NPR ${baseAmount.toLocaleString()}</span>
                </div>
                ${discountAmount > 0 ? `
                <div class="payment-row" style="color: #dc2626;">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                ` : ''}
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span style="color: #2c766e;">NPR ${grandTotal.toLocaleString()}</span>
                </div>
                <div class="payment-row" style="color: #16a34a;">
                  <span>Total Paid:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                ${remainingAmount > 0 ? `
                <div class="payment-row" style="color: #dc2626; font-weight: bold;">
                  <span>Outstanding Balance:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                <p style="margin-top: 10px; font-size: 13px; color: #991b1b;">
                  <strong>Please clear the outstanding balance at your earliest convenience.</strong>
                </p>
                ` : `
                <div class="payment-row" style="color: #16a34a; font-weight: bold;">
                  <span>Balance Due:</span>
                  <span>NPR 0 (Fully Paid)</span>
                </div>
                <p style="margin-top: 10px; font-size: 13px; color: #166534; text-align: center;">
                  ✅ <strong>All payments complete. Thank you!</strong>
                </p>
                `}
              </div>
            </div>
            
            <p><strong>We'd love to hear from you:</strong></p>
            <ul>
              <li><a href="${company.website}" style="color: #2c766e; text-decoration: none;">Visit our website</a> to book your next trip</li>
              <li>Leave a review about your experience</li>
              <li>Share your feedback to help us improve</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${company.website}" style="display: inline-block; background: #2c766e; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold;">Book Your Next Trip</a>
            </div>
            
            <p>We look forward to serving you again in the future!</p>
            
            <div class="company-info">
              <h3><strong>${company.company_name}</strong></h3>
              <p><strong>${company.tagline}</strong></p>
              <p>📍 ${company.address}</p>
              <p>📧 ${company.email}</p>
              <p>📞 ${company.phone}</p>
              <p>🌐 ${company.website}</p>
            </div>
            
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} ${company.company_name}. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  };
}

// Send specific email types
export async function sendBookingConfirmationEmail(booking: any, vehicle: any) {
  const email = getBookingConfirmationEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
  });
}

export async function sendBookingConfirmedEmail(booking: any, vehicle: any) {
  const email = await getBookingConfirmedEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
  });
}

export async function sendBeforeTripReminderEmail(booking: any, vehicle: any) {
  const email = await getBeforeTripReminderEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
  });
}

export async function sendAfterTripEmail(booking: any, vehicle: any) {
  const email = await getAfterTripEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
  });
}
