import { Resend } from "resend";
import { supabase } from "@/lib/supabase";
import jsPDF from "jspdf";

// Lazy initialization of Resend client to handle missing API key
let resendClient: Resend | null = null;

const getResendClient = () => {
  if (!resendClient && process.env.RESEND_API_KEY) {
    resendClient = new Resend(process.env.RESEND_API_KEY);
  }
  return resendClient;
};

// Default sender email (you need to verify this domain in Resend)
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "noreply@yourdomain.com";

// Fetch company settings from database
async function getCompanySettings() {
  try {
    const { data: appSettings } = await supabase
      .from("app_settings")
      .select("*");

    if (appSettings && appSettings.length > 0) {
      const settingsMap: Record<string, string> = {};
      appSettings.forEach((s: any) => {
        settingsMap[s.key] = s.value;
      });

      return {
        company_name: settingsMap.company_name || "A.S. MOBILITY PVT. LTD.",
        tagline: settingsMap.company_tagline || "DRIVE | RENT | TRUST",
        address: settingsMap.company_address || "Banasthali, Kathmandu, Nepal",
        website: settingsMap.company_website || "www.asselfdrive.com",
        email: settingsMap.company_email || "info@asselfdrive.com",
        phone: settingsMap.company_phone || "+977 970-452-0781",
      };
    }
  } catch (error) {
    console.error("Failed to fetch company settings:", error);
  }

  // Return default values if fetch fails
  return {
    company_name: "A.S. MOBILITY PVT. LTD.",
    tagline: "DRIVE | RENT | TRUST",
    address: "Banasthali, Kathmandu, Nepal",
    website: "www.asselfdrive.com",
    email: "info@asselfdrive.com",
    phone: "+977 970-452-0781",
  };
}

export interface EmailData {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

export async function sendEmail({ to, subject, html, attachments }: EmailData) {
  const client = getResendClient();

  console.log("📧 Email sending attempt:", {
    to,
    from: FROM_EMAIL,
    subject,
    attachments: attachments?.length || 0,
  });

  if (!client) {
    console.warn("❌ RESEND_API_KEY not configured. Email sending skipped.");
    return { success: false, error: "API key not configured" };
  }

  try {
    const emailData: any = {
      from: FROM_EMAIL,
      to,
      subject,
      html,
    };

    if (attachments && attachments.length > 0) {
      emailData.attachments = attachments;
    }

    const result = await client.emails.send(emailData);
    if (result.error) {
      console.error("Email provider rejected the message:", result.error);
      return { success: false, error: result.error };
    }
    console.log("✅ Email sent successfully:", result);
    return { success: true, data: result };
  } catch (error) {
    console.error("❌ Failed to send email:", error);
    return { success: false, error };
  }
}

// Email Templates
export function getBookingConfirmationEmail(booking: any, vehicle: any) {
  const startDate = new Date(booking.start_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const endDate = new Date(booking.end_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal =
    discountAmount > 0
      ? baseAmount - discountAmount
      : Number(booking.total_amount || baseAmount);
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
          .remaining-row { color: ${remainingAmount > 0 ? "#dc2626" : "#16a34a"}; font-weight: bold; }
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
                <span>${booking.booking_code || "Pending"}</span>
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
                <span>${booking.pickup_time || "10:00"}</span>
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
                ${
                  discountAmount > 0
                    ? `
                <div class="payment-row discount-row">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${
                  paidAmount > 0
                    ? `
                <div class="payment-row" style="color: #16a34a;">
                  <span>Paid Amount:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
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
    `,
  };
}

export async function getBookingConfirmedEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const startDate = new Date(booking.start_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const endDate = new Date(booking.end_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal =
    discountAmount > 0
      ? baseAmount - discountAmount
      : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);
  const paymentStatus =
    paidAmount >= grandTotal ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid";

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
          .remaining-row { color: ${remainingAmount > 0 ? "#dc2626" : "#16a34a"}; font-weight: bold; font-size: 15px; }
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
                <span>${booking.pickup_time || "10:00"}</span>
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
                ${
                  discountAmount > 0
                    ? `
                <div class="payment-row discount-row">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${
                  paidAmount > 0
                    ? `
                <div class="payment-row paid-row">
                  <span>Paid Amount:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row remaining-row">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                <div class="payment-row" style="margin-top: 8px;">
                  <span>Payment Status:</span>
                  <span class="status status-${paymentStatus.toLowerCase()}">${paymentStatus}</span>
                </div>
                ${
                  remainingAmount === 0
                    ? `
                <p style="text-align: center; color: #16a34a; font-weight: bold; margin-top: 10px;">✅ Fully Paid - Thank you!</p>
                `
                    : ""
                }
              </div>
            </div>
            
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>Please bring a valid driving license and ID proof at pickup</li>
              <li>Arrive at the pickup location at least 15 minutes early</li>
              <li>Contact us if you need to modify or cancel your booking</li>
              ${remainingAmount > 0 ? `<li style="color: #dc2626;"><strong>Please pay the remaining balance of NPR ${remainingAmount.toLocaleString()} before or at pickup</strong></li>` : ""}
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
    `,
  };
}

export async function getBeforeTripReminderEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const startDate = new Date(booking.start_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const daysUntilTrip = Math.ceil(
    (new Date(booking.start_date).getTime() - new Date().getTime()) /
      (1000 * 60 * 60 * 24),
  );

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal =
    discountAmount > 0
      ? baseAmount - discountAmount
      : Number(booking.total_amount || baseAmount);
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
          .payment-alert { background: ${remainingAmount > 0 ? "#fee2e2" : "#d1fae5"}; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid ${remainingAmount > 0 ? "#fca5a5" : "#6ee7b7"}; }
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
                <span>${booking.pickup_time || "10:00"}</span>
              </div>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code}</span>
              </div>
              
              <div class="payment-alert">
                <h4 style="margin: 0 0 10px 0;">${remainingAmount > 0 ? "⚠️ Payment Reminder" : "✅ Payment Complete"}</h4>
                <div class="payment-row">
                  <span>Total Amount:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${
                  paidAmount > 0
                    ? `
                <div class="payment-row" style="color: #16a34a;">
                  <span>Already Paid:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row" style="font-weight: bold; color: ${remainingAmount > 0 ? "#dc2626" : "#16a34a"};">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                ${
                  remainingAmount > 0
                    ? `
                <p style="margin-top: 10px; font-size: 13px; color: #991b1b;">
                  <strong>Please ensure the remaining balance is paid before pickup.</strong>
                </p>
                `
                    : `
                <p style="margin-top: 10px; font-size: 13px; color: #166534;">
                  <strong>Thank you! Your payment is complete.</strong>
                </p>
                `
                }
              </div>
            </div>
            
            <p><strong>Don't forget:</strong></p>
            <ul>
              <li>Bring your valid driving license</li>
              <li>Bring a government-issued ID</li>
              <li>Arrive at the pickup location on time</li>
              <li>Review the pickup location details</li>
              ${remainingAmount > 0 ? `<li style="color: #dc2626;"><strong>Pay the remaining NPR ${remainingAmount.toLocaleString()} at pickup</strong></li>` : ""}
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
    `,
  };
}

export async function getAfterTripEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const endDate = new Date(booking.end_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Calculate amounts properly
  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal =
    discountAmount > 0
      ? baseAmount - discountAmount
      : Number(booking.total_amount || baseAmount);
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
                ${
                  discountAmount > 0
                    ? `
                <div class="payment-row" style="color: #dc2626;">
                  <span>Discount:</span>
                  <span>- NPR ${discountAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row total-row">
                  <span>Grand Total:</span>
                  <span style="color: #2c766e;">NPR ${grandTotal.toLocaleString()}</span>
                </div>
                <div class="payment-row" style="color: #16a34a;">
                  <span>Total Paid:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                ${
                  remainingAmount > 0
                    ? `
                <div class="payment-row" style="color: #dc2626; font-weight: bold;">
                  <span>Outstanding Balance:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
                <p style="margin-top: 10px; font-size: 13px; color: #991b1b;">
                  <strong>Please clear the outstanding balance at your earliest convenience.</strong>
                </p>
                `
                    : `
                <div class="payment-row" style="color: #16a34a; font-weight: bold;">
                  <span>Balance Due:</span>
                  <span>NPR 0 (Fully Paid)</span>
                </div>
                <p style="margin-top: 10px; font-size: 13px; color: #166534; text-align: center;">
                  ✅ <strong>All payments complete. Thank you!</strong>
                </p>
                `
                }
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
    `,
  };
}

// Send specific email types
export async function sendBookingConfirmationEmail(
  booking: any,
  vehicle: any,
  attachments?: EmailData["attachments"],
) {
  const email = getBookingConfirmationEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
    attachments,
  });
}

export async function sendBookingConfirmedEmail(
  booking: any,
  vehicle: any,
  attachments?: EmailData["attachments"],
) {
  const email = await getBookingConfirmedEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
    attachments,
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

export async function getTripStartedEmail(booking: any, vehicle: any) {
  const company = await getCompanySettings();
  const startDate = new Date(booking.start_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const endDate = new Date(booking.end_date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const baseAmount = Number(booking.base_amount || booking.total_amount || 0);
  const discountAmount = Number(booking.discount_amount || 0);
  const grandTotal =
    discountAmount > 0
      ? baseAmount - discountAmount
      : Number(booking.total_amount || baseAmount);
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, grandTotal - paidAmount);

  return {
    subject: `Your Trip Has Started! - ${vehicle.name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Trip Started</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #1f7668, #1b5f8b); color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .booking-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          .status { display: inline-block; padding: 5px 15px; border-radius: 20px; font-size: 14px; font-weight: bold; }
          .status-active { background: #dbeafe; color: #1e40af; }
          .company-info { background: #f0f8f0; padding: 15px; border-radius: 8px; margin-top: 20px; font-size: 13px; }
          .company-info p { margin: 5px 0; }
          .trip-icon { font-size: 48px; margin-bottom: 10px; }
          .payment-alert { background: ${remainingAmount > 0 ? "#fee2e2" : "#d1fae5"}; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid ${remainingAmount > 0 ? "#fca5a5" : "#6ee7b7"}; }
          .payment-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="trip-icon">🚗</div>
            <h1>Your Trip Has Started!</h1>
            <p>Have a safe and enjoyable journey</p>
          </div>
          <div class="content">
            <p>Dear ${booking.customer_name},</p>
            <p>Your rental trip with <strong>${vehicle.name}</strong> has officially begun today! We hope you have a wonderful experience.</p>
            
            <div class="booking-details">
              <h3>Trip Details</h3>
              <div class="detail-row">
                <span><strong>Booking Code:</strong></span>
                <span>${booking.booking_code}</span>
              </div>
              <div class="detail-row">
                <span><strong>Vehicle:</strong></span>
                <span>${vehicle.name}</span>
              </div>
              <div class="detail-row">
                <span><strong>Trip Start:</strong></span>
                <span>${startDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Trip End:</strong></span>
                <span>${endDate}</span>
              </div>
              <div class="detail-row">
                <span><strong>Status:</strong></span>
                <span class="status status-active">Active</span>
              </div>
              
              <div class="payment-alert">
                <h4 style="margin: 0 0 10px 0;">${remainingAmount > 0 ? "⚠️ Payment Reminder" : "✅ Payment Complete"}</h4>
                <div class="payment-row">
                  <span>Total Amount:</span>
                  <span>NPR ${grandTotal.toLocaleString()}</span>
                </div>
                ${
                  paidAmount > 0
                    ? `
                <div class="payment-row" style="color: #16a34a;">
                  <span>Paid:</span>
                  <span>NPR ${paidAmount.toLocaleString()}</span>
                </div>
                `
                    : ""
                }
                <div class="payment-row" style="font-weight: bold; color: ${remainingAmount > 0 ? "#dc2626" : "#16a34a"};">
                  <span>Balance Due:</span>
                  <span>NPR ${remainingAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>
            
            <p><strong>Important Reminders:</strong></p>
            <ul>
              <li>Drive safely and follow all traffic rules</li>
              <li>Keep the vehicle clean and in good condition</li>
              <li>Contact us immediately in case of any emergency</li>
              <li>Return the vehicle on time to avoid late charges</li>
              ${remainingAmount > 0 ? `<li style="color: #dc2626;"><strong>Please clear the outstanding balance of NPR ${remainingAmount.toLocaleString()}</strong></li>` : ""}
            </ul>
            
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
    `,
  };
}

export async function sendTripStartedEmail(
  booking: any,
  vehicle: any,
  attachments?: EmailData["attachments"],
) {
  const email = await getTripStartedEmail(booking, vehicle);
  return sendEmail({
    to: booking.customer_email,
    subject: email.subject,
    html: email.html,
    attachments,
  });
}

export async function getInvoiceEmail(
  booking: any,
  vehicle: any,
  invoiceData: any,
) {
  const company = await getCompanySettings();

  // Fetch terms from app_settings
  let defaultTerms = [
    "Valid driving license required for self-drive rentals.",
    "Vehicle is for personal use only. Commercial, public or rental use prohibited.",
    "No illegal activities, off-road driving, or racing allowed.",
    "Renter is liable for all traffic fines and violations.",
    "Renter responsible for damages due to negligence or reckless driving.",
    "In case of breakdown or accident, inform company immediately.",
    "Damages not covered by insurance must be paid by renter.",
    "In case of damage or accident, rental charges apply for repair.",
    "If renter fails to pay dues, company may recover via security cheque.",
    "If renter is unreachable after accident, company may use security cheque.",
    "Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.",
    "NPR 1,000 cleaning fee applies for excessively dirty vehicle.",
    "Advance payment confirms booking. Cancellation charges apply.",
    "Vehicle must be returned with same fuel level; otherwise charges apply.",
    "Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.",
    "Next day processing at 7:00 AM.",
  ];

  try {
    const { data: appSettings } = await supabase
      .from("app_settings")
      .select("*");
    if (appSettings && appSettings.length > 0) {
      const settingsMap: Record<string, string> = {};
      appSettings.forEach((s: any) => {
        settingsMap[s.key] = s.value;
      });

      if (settingsMap.terms_conditions) {
        try {
          const parsed = JSON.parse(settingsMap.terms_conditions);
          if (Array.isArray(parsed) && parsed.length > 0) defaultTerms = parsed;
        } catch {
          const lines = settingsMap.terms_conditions
            .split("\n")
            .map((line: string) => line.replace(/^\d+\.\s*/, "").trim())
            .filter((line: string) => line.length > 0);
          if (lines.length > 0) defaultTerms = lines;
        }
      }
    }
  } catch (error) {
    console.error("Failed to fetch terms from settings:", error);
  }

  // Use invoice terms if provided, otherwise use database terms
  const terms =
    invoiceData?.terms &&
    Array.isArray(invoiceData.terms) &&
    invoiceData.terms.length > 0
      ? invoiceData.terms
      : defaultTerms;

  // Calculate amounts from invoice data or booking
  const calculateAmount = (qty: string, rate: number) => {
    const match = qty?.match?.(/^([\d.]+)/);
    const days = match ? parseFloat(match[1]) : 0;
    return days * (rate || 0);
  };

  // Calculate subtotal from line items
  let subtotal = 0;
  if (invoiceData?.lineItems && invoiceData.lineItems.length > 0) {
    subtotal = invoiceData.lineItems.reduce(
      (sum: number, item: any) => sum + calculateAmount(item.qty, item.rate),
      0,
    );
  } else {
    subtotal = Number(booking.base_amount || booking.total_amount || 0);
  }

  const discountAmount = Number(
    invoiceData?.payment?.discount || booking.discount_amount || 0,
  );
  const grandTotal = subtotal - discountAmount;
  const paidAmount = Number(
    invoiceData?.payment?.paid || booking.paid_amount || 0,
  );
  const remainingAmount = Math.max(0, grandTotal - paidAmount);
  const paymentStatus =
    paidAmount >= grandTotal && grandTotal > 0
      ? "Paid"
      : paidAmount > 0
        ? "Partial"
        : "Unpaid";
  const invoiceNumber = invoiceData?.invoiceNumber || "N/A";
  const bookingRef = invoiceData?.bookingRef || booking.booking_code || "N/A";
  const issueDate =
    invoiceData?.issueDate ||
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  // Customer details
  const customer = {
    name: invoiceData?.customer?.name || booking.customer_name || "",
    contact: invoiceData?.customer?.contact || booking.customer_phone || "",
    address: invoiceData?.customer?.address || "Kathmandu, Nepal",
    dob: invoiceData?.customer?.dob || "",
    license: invoiceData?.customer?.license || "",
  };

  // Vehicle details
  const vehicleDetails = {
    name: invoiceData?.vehicle?.name || vehicle?.name || "Vehicle",
    plateNo: invoiceData?.vehicle?.plateNo || vehicle?.vehicle_number || "",
    type:
      invoiceData?.vehicle?.type ||
      `${vehicle?.category || "Sedan"} | Automatic`,
    color: invoiceData?.vehicle?.color || "",
    seat: invoiceData?.vehicle?.seat || "5 Seater",
  };

  // Booking details
  const bookingDetails = {
    pickup:
      invoiceData?.booking?.pickup ||
      `${booking.start_date} — ${booking.pickup_time || "10:00 AM"}`,
    dropoff: invoiceData?.booking?.dropoff || `${booking.end_date} — 6:00 PM`,
    location: invoiceData?.booking?.location || "",
    purpose: invoiceData?.booking?.purpose || "Trip",
    driveType:
      invoiceData?.booking?.driveType ||
      (booking.driver_option === "with_driver" ? "With Driver" : "Self Drive"),
    rentalType: invoiceData?.booking?.rentalType || "Inside Valley",
  };

  // Build line items HTML
  let lineItemsHtml = "";
  if (invoiceData?.lineItems && invoiceData.lineItems.length > 0) {
    lineItemsHtml = invoiceData.lineItems
      .map(
        (item: any, idx: number) => `
      <tr style="border-top: 1px solid #000;">
        <td style="padding: 6px; text-align: center; font-weight: 500;">${idx + 1}</td>
        <td style="padding: 6px; font-weight: 500;">${item.description || ""}</td>
        <td style="padding: 6px; text-align: center;">${item.qty || ""}</td>
        <td style="padding: 6px; text-align: right;">Rs. ${Number(item.rate || 0).toLocaleString("en-IN")}</td>
        <td style="padding: 6px; text-align: right; font-weight: bold; color: #1f7668;">Rs. ${calculateAmount(item.qty, item.rate).toLocaleString("en-IN")}</td>
      </tr>
    `,
      )
      .join("");
  } else {
    const days =
      booking.start_date && booking.end_date
        ? Math.max(
            1,
            Math.ceil(
              (new Date(booking.end_date).getTime() -
                new Date(booking.start_date).getTime()) /
                86400000,
            ) + 1,
          )
        : 1;
    const ratePerDay = days > 0 ? subtotal / days : 0;
    lineItemsHtml = `
      <tr style="border-top: 1px solid #000;">
        <td style="padding: 6px; text-align: center; font-weight: 500;">1</td>
        <td style="padding: 6px; font-weight: 500;">${vehicle?.name || "Vehicle"} Rental</td>
        <td style="padding: 6px; text-align: center;">${days} Days</td>
        <td style="padding: 6px; text-align: right;">Rs. ${ratePerDay.toLocaleString("en-IN")}</td>
        <td style="padding: 6px; text-align: right; font-weight: bold; color: #1f7668;">Rs. ${subtotal.toLocaleString("en-IN")}</td>
      </tr>
    `;
  }

  // Build terms HTML (2 columns)
  const halfLength = Math.ceil(terms.length / 2);
  const termsCol1 = terms.slice(0, halfLength);
  const termsCol2 = terms.slice(halfLength);

  const termsHtml = `
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="vertical-align: top; width: 50%; padding-right: 10px;">
          ${termsCol1.map((term: string, idx: number) => `<p style="margin: 3px 0; font-size: 9px;"><strong>${idx + 1}.</strong> ${term}</p>`).join("")}
        </td>
        <td style="vertical-align: top; width: 50%; padding-left: 10px;">
          ${termsCol2.map((term: string, idx: number) => `<p style="margin: 3px 0; font-size: 9px;"><strong>${halfLength + idx + 1}.</strong> ${term}</p>`).join("")}
        </td>
      </tr>
    </table>
  `;

  // Payment status badge
  const statusBadge =
    paymentStatus === "Paid"
      ? '<span style="display: inline-block; padding: 2px 10px; background: #dcfce7; color: #166534; font-size: 10px; font-weight: bold; border-radius: 2px;">Paid</span>'
      : paymentStatus === "Partial"
        ? '<span style="display: inline-block; padding: 2px 10px; background: #fef9c3; color: #854d0e; font-size: 10px; font-weight: bold; border-radius: 2px;">Partial</span>'
        : '<span style="display: inline-block; padding: 2px 10px; background: #fee2e2; color: #991b1b; font-size: 10px; font-weight: bold; border-radius: 2px;">Unpaid</span>';

  // Auto remarks
  const remarks =
    paidAmount >= grandTotal && grandTotal > 0
      ? "Paid in full. Thank you!"
      : paidAmount > 0
        ? `Partial paid. Remaining: NPR ${remainingAmount.toLocaleString("en-IN")}`
        : "Payment pending";

  return {
    subject: `Invoice ${invoiceNumber} - ${company.company_name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${invoiceNumber}</title>
      </head>
      <body style="margin: 0; padding: 20px; background: #f3f4f6; font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #333;">
        <div style="max-width: 650px; margin: 0 auto; background: white; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
          
          <!-- Top Bar -->
          <div style="padding: 8px 30px; border-bottom: 1px solid #e5e7eb; font-size: 9px; color: #6b7280;">
            <span>${company.website}</span> &nbsp;&nbsp;|&nbsp;&nbsp;
            <span>${company.email}</span> &nbsp;&nbsp;|&nbsp;&nbsp;
            <span>${company.phone}</span>
          </div>
          
          <!-- Header -->
          <div style="padding: 20px 30px; display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <div style="display: flex; align-items: flex-start; gap: 8px;">
              <img src="https://asselfdrive.com/assets/images/ASMOBILITY.jpeg" alt="Logo" style="width: 48px; height: 48px; border-radius: 50%; object-fit: cover; border: 1px solid #e5e7eb;" onerror="this.style.display='none'" />
              <div>
                <h1 style="margin: 0; font-size: 18px; font-weight: 900; text-transform: uppercase; letter-spacing: -0.5px; color: #111;">${company.company_name}</h1>
                <p style="margin: 2px 0 0; font-size: 9px; font-weight: 600; color: #1f7668; letter-spacing: 1px;">${company.tagline}</p>
                <p style="margin: 2px 0 0; font-size: 10px; color: #6b7280;">${company.address}</p>
              </div>
            </div>
            <div style="text-align: right;">
              <p style="margin: 0; font-size: 8px; text-transform: uppercase; letter-spacing: 2px; font-weight: bold; color: #6b7280;">CAR RENTAL INVOICE</p>
              <h2 style="margin: 4px 0 0; font-size: 20px; font-weight: 900; color: #111;">${invoiceNumber}</h2>
              <p style="margin: 4px 0 0; font-size: 9px;"><span style="color: #6b7280;">Booking Ref:</span> <strong>${bookingRef}</strong></p>
              <p style="margin: 2px 0 0; font-size: 9px;"><span style="color: #6b7280;">Issue Date:</span> <strong>${issueDate}</strong></p>
            </div>
          </div>
          
          <!-- Customer & Vehicle Details -->
          <div style="padding: 0 30px; margin-bottom: 15px;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="width: 50%; vertical-align: top; border: 1px solid #000; padding: 10px;">
                  <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 4px 8px; margin: -10px -10px 8px -10px;">Customer</div>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 50px;">Name:</span> <strong>${customer.name}</strong></p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 50px;">Contact:</span> ${customer.contact}</p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 50px;">Address:</span> ${customer.address}</p>
                  ${customer.dob ? `<p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 50px;">DOB:</span> ${customer.dob}</p>` : ""}
                  ${customer.license ? `<p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 50px;">License:</span> ${customer.license}</p>` : ""}
                </td>
                <td style="width: 50%; vertical-align: top; border: 1px solid #000; border-left: none; padding: 10px;">
                  <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 4px 8px; margin: -10px -10px 8px -10px;">Vehicle Details</div>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Vehicle:</span> <strong>${vehicleDetails.name}</strong></p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Plate No.:</span> ${vehicleDetails.plateNo}</p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Type:</span> ${vehicleDetails.type}</p>
                  ${vehicleDetails.color ? `<p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Color:</span> ${vehicleDetails.color}</p>` : ""}
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Seat:</span> ${vehicleDetails.seat}</p>
                </td>
              </tr>
            </table>
          </div>
          
          <!-- Booking Details -->
          <div style="padding: 0 30px; margin-bottom: 15px;">
            <div style="border: 1px solid #000; padding: 10px;">
              <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 4px 8px; margin: -10px -10px 8px -10px;">Booking Details</div>
              <table style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td style="width: 45%; vertical-align: middle;">
                    <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Pickup:</span> ${bookingDetails.pickup}</p>
                    <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Drop-off:</span> ${bookingDetails.dropoff}</p>
                    ${bookingDetails.location ? `<p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Location:</span> ${bookingDetails.location}</p>` : ""}
                    ${bookingDetails.purpose ? `<p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 55px;">Purpose:</span> ${bookingDetails.purpose}</p>` : ""}
                  </td>
                  <td style="width: 40%; vertical-align: middle;">
                    <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 70px;">Drive Type:</span> ${bookingDetails.driveType}</p>
                    <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 70px;">Rental Type:</span> ${bookingDetails.rentalType}</p>
                  </td>
                  <td style="width: 15%; vertical-align: middle; text-align: center;">
                    <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=https://asselfdrive.com/bill/${bookingRef}" alt="QR Code" style="width: 55px; height: 55px; display: block; margin: 0 auto;" />
                    <p style="font-size: 7px; color: #6b7280; margin: 2px 0 0; text-align: center;">SCAN TO VERIFY</p>
                  </td>
                </tr>
              </table>
            </div>
          </div>
          
          <!-- Line Items Table -->
          <div style="padding: 0 30px; margin-bottom: 15px;">
            <div style="border: 1px solid #000;">
              <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 4px 8px; border-bottom: 1px solid #000;">Rental Details</div>
              <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
                <thead>
                  <tr style="background: #f9fafb; border-bottom: 1px solid #d1d5db;">
                    <th style="padding: 8px 6px; text-align: left; font-weight: bold; width: 30px;">S.N</th>
                    <th style="padding: 8px 6px; text-align: left; font-weight: bold;">Description</th>
                    <th style="padding: 8px 6px; text-align: center; font-weight: bold; width: 70px;">Qty (Days)</th>
                    <th style="padding: 8px 6px; text-align: right; font-weight: bold; width: 80px;">Rate/Day</th>
                    <th style="padding: 8px 6px; text-align: right; font-weight: bold; width: 80px;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${lineItemsHtml}
                </tbody>
              </table>
            </div>
          </div>
          
          <!-- Payment & Totals -->
          <div style="padding: 0 30px; margin-bottom: 15px;">
            <table style="width: 100%;">
              <tr>
                <td style="width: 50%; vertical-align: top; border: 1px solid #000; padding: 10px;">
                  <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 4px 8px; margin: -10px -10px 8px -10px;">Payment</div>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 60px;">Status:</span> ${statusBadge}</p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 60px;">Method:</span> ${invoiceData?.payment?.method || "Cash"}</p>
                  <p style="margin: 3px 0; font-size: 10px;"><span style="color: #6b7280; display: inline-block; width: 60px;">Paid:</span> Rs. ${paidAmount.toLocaleString("en-IN")}</p>
                  <p style="margin: 3px 0; font-size: 10px; font-weight: 600; color: ${remainingAmount > 0 ? "#dc2626" : "#16a34a"};"><span style="color: #6b7280; display: inline-block; width: 60px; font-weight: normal;">Remaining:</span> Rs. ${remainingAmount.toLocaleString("en-IN")}</p>
                  <p style="margin: 5px 0 0; font-size: 9px; color: #6b7280; font-style: italic;"><span style="display: inline-block; width: 60px; font-style: normal;">Remarks:</span> ${remarks}</p>
                </td>
                <td style="width: 50%; vertical-align: top; padding: 10px 10px 10px 20px;">
                  <p style="margin: 3px 0; font-size: 10px; display: flex; justify-content: space-between;"><span style="color: #6b7280;">Subtotal</span> <span style="font-weight: 500;">Rs. ${subtotal.toLocaleString("en-IN")}</span></p>
                  <p style="margin: 3px 0; font-size: 10px; display: flex; justify-content: space-between; color: #dc2626;"><span>Discount</span> <span style="font-weight: 500;">- Rs. ${discountAmount.toLocaleString("en-IN")}</span></p>
                  <p style="margin: 8px 0 0; padding-top: 6px; border-top: 1px solid #d1d5db; font-size: 11px; font-weight: bold; display: flex; justify-content: space-between;"><span>Grand Total</span> <span style="color: #1f7668;">Rs. ${grandTotal.toLocaleString("en-IN")}</span></p>
                </td>
              </tr>
            </table>
          </div>
          
          <!-- Terms & Conditions -->
          <div style="padding: 0 30px; margin-bottom: 15px;">
            <div style="border: 1px solid #000; padding: 12px;">
              <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold; background: #f3f4f6; padding: 6px 8px; margin: -12px -12px 12px -12px;">Terms & Conditions</div>
              ${termsHtml}
            </div>
          </div>
          
          <!-- Signature Section -->
          <div style="padding: 20px 30px 30px; border-top: 2px solid #9ca3af; margin: 0 30px;">
            <table style="width: 100%;">
              <tr>
                <td style="width: 50%; text-align: center; padding-top: 40px;">
                  <div style="border-bottom: 2px solid #000; width: 180px; margin: 0 auto 8px;"></div>
                  <p style="margin: 0; font-size: 11px; font-weight: bold;">Received by (Customer)</p>
                </td>
                <td style="width: 50%; text-align: center; padding-top: 40px;">
                  <div style="border-bottom: 2px solid #000; width: 180px; margin: 0 auto 8px;"></div>
                  <p style="margin: 0; font-size: 11px; font-weight: bold;">Authorized by ${company.company_name}</p>
                </td>
              </tr>
            </table>
          </div>
          
        </div>
        
        <div style="text-align: center; padding: 20px; font-size: 11px; color: #6b7280;">
          <p style="margin: 0;">This is a computer generated invoice from <strong style="color: #1f7668;">${company.company_name}</strong></p>
          <p style="margin: 5px 0 0;">For any queries, contact us at ${company.email} or ${company.phone}</p>
        </div>
      </body>
      </html>
    `,
  };
}

// Generate PDF from invoice data (server-side compatible)
async function generateInvoicePDF(
  booking: any,
  vehicle: any,
  invoiceData: any,
): Promise<Buffer> {
  const company = await getCompanySettings();

  // Calculate amounts
  const calculateAmount = (qty: string, rate: number) => {
    const match = qty?.match?.(/^([\d.]+)/);
    const days = match ? parseFloat(match[1]) : 0;
    return days * (rate || 0);
  };

  let subtotal = 0;
  if (invoiceData?.lineItems && invoiceData.lineItems.length > 0) {
    subtotal = invoiceData.lineItems.reduce(
      (sum: number, item: any) => sum + calculateAmount(item.qty, item.rate),
      0,
    );
  } else {
    subtotal = Number(booking.base_amount || booking.total_amount || 0);
  }

  const discountAmount = Number(
    invoiceData?.payment?.discount || booking.discount_amount || 0,
  );
  const grandTotal = subtotal - discountAmount;
  const paidAmount = Number(
    invoiceData?.payment?.paid || booking.paid_amount || 0,
  );
  const remainingAmount = Math.max(0, grandTotal - paidAmount);
  const invoiceNumber = invoiceData?.invoiceNumber || "N/A";
  const bookingRef = invoiceData?.bookingRef || booking.booking_code || "N/A";
  const issueDate =
    invoiceData?.issueDate ||
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  // Customer details
  const customer = {
    name: invoiceData?.customer?.name || booking.customer_name || "",
    contact: invoiceData?.customer?.contact || booking.customer_phone || "",
    address: invoiceData?.customer?.address || "Kathmandu, Nepal",
  };

  // Vehicle details
  const vehicleDetails = {
    name: invoiceData?.vehicle?.name || vehicle?.name || "Vehicle",
    plateNo: invoiceData?.vehicle?.plateNo || vehicle?.vehicle_number || "",
    type:
      invoiceData?.vehicle?.type ||
      `${vehicle?.category || "Sedan"} | Automatic`,
  };

  // Build line items
  let lineItems: any[] = [];
  if (invoiceData?.lineItems && invoiceData.lineItems.length > 0) {
    lineItems = invoiceData.lineItems.map((item: any, idx: number) => ({
      sn: idx + 1,
      description: item.description || "",
      qty: item.qty || "",
      rate: Number(item.rate || 0),
      amount: calculateAmount(item.qty, item.rate),
    }));
  } else {
    const days =
      booking.start_date && booking.end_date
        ? Math.max(
            1,
            Math.ceil(
              (new Date(booking.end_date).getTime() -
                new Date(booking.start_date).getTime()) /
                86400000,
            ) + 1,
          )
        : 1;
    const ratePerDay = days > 0 ? subtotal / days : 0;
    lineItems = [
      {
        sn: 1,
        description: `${vehicle?.name || "Vehicle"} Rental`,
        qty: `${days} Days`,
        rate: ratePerDay,
        amount: subtotal,
      },
    ];
  }

  // Create PDF using jsPDF
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 15;
  let y = margin;

  // Add logo to PDF header (fetch as base64)
  try {
    const logoUrl = "https://asselfdrive.com/assets/images/ASMOBILITY.jpeg";
    const logoResponse = await fetch(logoUrl);
    const logoBuffer = await logoResponse.arrayBuffer();
    const logoBase64 = Buffer.from(logoBuffer).toString("base64");
    pdf.addImage(
      `data:image/jpeg;base64,${logoBase64}`,
      "JPEG",
      margin,
      y - 2,
      14,
      14,
    );
    // Company name next to logo
    pdf.setFontSize(16);
    pdf.setTextColor(0);
    pdf.setFont("helvetica", "bold");
    pdf.text(company.company_name.toUpperCase(), margin + 17, y + 5);
    pdf.setFontSize(8);
    pdf.setTextColor(31, 118, 104);
    pdf.text(company.tagline, margin + 17, y + 10);
    pdf.setFontSize(9);
    pdf.setTextColor(100);
    pdf.setFont("helvetica", "normal");
    pdf.text(company.address, margin + 17, y + 15);
  } catch {
    // Fallback: text-only header if logo fetch fails
    pdf.setFontSize(16);
    pdf.setTextColor(0);
    pdf.setFont("helvetica", "bold");
    pdf.text(company.company_name.toUpperCase(), margin, y + 5);
    pdf.setFontSize(8);
    pdf.setTextColor(31, 118, 104);
    pdf.text(company.tagline, margin, y + 10);
    pdf.setFontSize(9);
    pdf.setTextColor(100);
    pdf.setFont("helvetica", "normal");
    pdf.text(company.address, margin, y + 15);
  }

  // Invoice number & date — right aligned, anchored to top of logo block
  pdf.setFontSize(8);
  pdf.setTextColor(100);
  pdf.setFont("helvetica", "bold");
  pdf.text("CAR RENTAL INVOICE", pageWidth - margin, margin + 2, {
    align: "right",
  });
  pdf.setFontSize(18);
  pdf.setTextColor(0);
  pdf.text(invoiceNumber, pageWidth - margin, margin + 9, { align: "right" });
  pdf.setFontSize(9);
  pdf.setTextColor(100);
  pdf.setFont("helvetica", "normal");
  pdf.text(`Booking Ref: ${bookingRef}`, pageWidth - margin, margin + 15, {
    align: "right",
  });
  pdf.text(`Issue Date: ${issueDate}`, pageWidth - margin, margin + 19, {
    align: "right",
  });

  y += 20;

  // Contact info line
  pdf.setFontSize(8);
  pdf.setTextColor(130);
  pdf.text(
    `${company.website}  |  ${company.email}  |  ${company.phone}`,
    margin,
    y,
  );
  y += 6;

  // Customer and Vehicle details
  pdf.setDrawColor(0);
  pdf.setLineWidth(0.2);
  pdf.rect(margin, y, 85, 35);
  pdf.rect(margin + 85, y, 85, 35);

  // Customer section
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("CUSTOMER", margin + 2, y + 5);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  pdf.setFontSize(10);
  pdf.text(`Name: ${customer.name}`, margin + 2, y + 12);
  pdf.text(`Contact: ${customer.contact}`, margin + 2, y + 18);
  pdf.text(`Address: ${customer.address}`, margin + 2, y + 24);

  // Vehicle section
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("VEHICLE DETAILS", margin + 87, y + 5);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  pdf.setFontSize(10);
  pdf.text(`Vehicle: ${vehicleDetails.name}`, margin + 87, y + 12);
  pdf.text(`Plate No: ${vehicleDetails.plateNo}`, margin + 87, y + 18);
  pdf.text(`Type: ${vehicleDetails.type}`, margin + 87, y + 24);
  y += 42;

  // Booking details
  pdf.setDrawColor(0);
  pdf.rect(margin, y, 170, 30);
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("BOOKING DETAILS", margin + 2, y + 5);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  pdf.setFontSize(10);
  pdf.text(
    `Pickup: ${booking.start_date} — ${booking.pickup_time || "10:00 AM"}`,
    margin + 2,
    y + 12,
  );
  pdf.text(`Drop-off: ${booking.end_date} — 6:00 PM`, margin + 2, y + 18);
  pdf.text(
    `Drive Type: ${booking.driver_option === "with_driver" ? "With Driver" : "Self Drive"}`,
    margin + 2,
    y + 24,
  );
  pdf.text(`Rental Type: Inside Valley`, margin + 70, y + 24);

  // Add QR code on the right side - positioned at far right edge (8px from right)
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=50x50&data=https://asselfdrive.com/bill/${bookingRef}`;
  try {
    const qrResponse = await fetch(qrCodeUrl);
    const qrBuffer = await qrResponse.arrayBuffer();
    const qrBase64 = Buffer.from(qrBuffer).toString("base64");
    pdf.addImage(
      `data:image/png;base64,${qrBase64}`,
      "PNG",
      margin + 170 - 8 - 18,
      y + 5,
      18,
      18,
    );
    pdf.setFontSize(7);
    pdf.setTextColor(100);
    pdf.text("SCAN TO VERIFY", margin + 170 - 8 - 18, y + 25);
  } catch (error) {
    // Fallback to text if QR code fetch fails
    pdf.setFontSize(7);
    pdf.setTextColor(100);
    pdf.text("SCAN TO VERIFY", margin + 170 - 8 - 18, y + 15);
    pdf.setFontSize(8);
    pdf.text("[QR Code]", margin + 170 - 8 - 16, y + 22);
  }

  y += 37;

  // Line items table
  pdf.setDrawColor(0);
  pdf.rect(margin, y, 170, 15 + lineItems.length * 8);

  // Table header
  pdf.setFillColor(249, 250, 251);
  pdf.rect(margin, y, 170, 8, "F");
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("S.N", margin + 3, y + 5);
  pdf.text("Description", margin + 15, y + 5);
  pdf.text("Qty", margin + 80, y + 5);
  pdf.text("Rate", margin + 110, y + 5);
  pdf.text("Amount", margin + 140, y + 5);
  y += 8;

  // Table rows
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(0);
  lineItems.forEach((item) => {
    pdf.text(String(item.sn), margin + 3, y + 5);
    pdf.text(item.description, margin + 15, y + 5);
    pdf.text(item.qty, margin + 80, y + 5);
    pdf.text(`Rs. ${item.rate.toLocaleString("en-IN")}`, margin + 110, y + 5);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(31, 118, 104);
    pdf.text(`Rs. ${item.amount.toLocaleString("en-IN")}`, margin + 140, y + 5);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(0);
    y += 8;
  });
  y += 8;

  // Payment and totals
  pdf.setDrawColor(0);
  pdf.rect(margin, y, 85, 30);
  pdf.rect(margin + 85, y, 85, 30);

  // Payment section
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("PAYMENT", margin + 2, y + 5);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  pdf.setFontSize(10);
  const paymentStatus =
    paidAmount >= grandTotal && grandTotal > 0
      ? "Paid"
      : paidAmount > 0
        ? "Partial"
        : "Unpaid";
  pdf.text(`Status: ${paymentStatus}`, margin + 2, y + 12);
  pdf.text(
    `Method: ${invoiceData?.payment?.method || "Cash"}`,
    margin + 2,
    y + 18,
  );
  pdf.text(
    `Paid: Rs. ${paidAmount.toLocaleString("en-IN")}`,
    margin + 2,
    y + 24,
  );

  // Totals section
  pdf.setFontSize(10);
  pdf.setTextColor(100);
  pdf.text(
    `Subtotal: Rs. ${subtotal.toLocaleString("en-IN")}`,
    margin + 87,
    y + 12,
  );
  pdf.setTextColor(220, 38, 38);
  pdf.text(
    `Discount: -Rs. ${discountAmount.toLocaleString("en-IN")}`,
    margin + 87,
    y + 18,
  );
  pdf.setDrawColor(0);
  pdf.line(margin + 85, y + 20, margin + 170, y + 20);
  pdf.setFontSize(11);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(31, 118, 104);
  pdf.text(
    `Grand Total: Rs. ${grandTotal.toLocaleString("en-IN")}`,
    margin + 87,
    y + 26,
  );
  y += 35;

  // Terms & Conditions — fetch full list from DB or invoiceData
  const defaultTermsPDF = [
    "Valid driving license required for self-drive rentals.",
    "Vehicle is for personal use only. Commercial, public or rental use prohibited.",
    "No illegal activities, off-road driving, or racing allowed.",
    "Renter is liable for all traffic fines and violations.",
    "Renter responsible for damages due to negligence or reckless driving.",
    "In case of breakdown or accident, inform company immediately.",
    "Damages not covered by insurance must be paid by renter.",
    "In case of damage or accident, rental charges apply for repair.",
    "If renter fails to pay dues, company may recover via security cheque.",
    "If renter is unreachable after accident, company may use security cheque.",
    "Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.",
    "NPR 1,000 cleaning fee applies for excessively dirty vehicle.",
    "Advance payment confirms booking. Cancellation charges apply.",
    "Vehicle must be returned with same fuel level; otherwise charges apply.",
    "Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.",
    "Next day processing at 7:00 AM.",
  ];

  let pdfTerms = defaultTermsPDF;

  // Prefer terms passed in invoiceData
  if (
    invoiceData?.terms &&
    Array.isArray(invoiceData.terms) &&
    invoiceData.terms.length > 0
  ) {
    pdfTerms = invoiceData.terms;
  } else {
    // Try fetching from database
    try {
      const { data: appSettings } = await supabase
        .from("app_settings")
        .select("*");
      if (appSettings && appSettings.length > 0) {
        const settingsMap: Record<string, string> = {};
        appSettings.forEach((s: any) => {
          settingsMap[s.key] = s.value;
        });
        if (settingsMap.terms_conditions) {
          try {
            const parsed = JSON.parse(settingsMap.terms_conditions);
            if (Array.isArray(parsed) && parsed.length > 0) pdfTerms = parsed;
          } catch {
            const lines = settingsMap.terms_conditions
              .split("\n")
              .map((line: string) => line.replace(/^\d+\.\s*/, "").trim())
              .filter((line: string) => line.length > 0);
            if (lines.length > 0) pdfTerms = lines;
          }
        }
      }
    } catch {
      /* use default */
    }
  }

  // Measure how tall the terms box needs to be
  // Each term line is ~5mm; wrap lines longer than ~155mm (approx 110 chars at font size 8)
  pdf.setFontSize(8);
  const maxLineWidth = 160; // mm available inside box
  let allTermLines: string[] = [];
  pdfTerms.forEach((term, idx) => {
    const prefix = `${idx + 1}. `;
    const wrapped = pdf.splitTextToSize(`${prefix}${term}`, maxLineWidth);
    wrapped.forEach((line: string, wi: number) => {
      // Indent continuation lines to align with text after "N. "
      allTermLines.push(wi === 0 ? line : `    ${line}`);
    });
  });

  const lineHeight = 4.5;
  const termsBoxPadTop = 10; // space for heading
  const termsBoxPadBottom = 4;
  const termsBoxHeight =
    termsBoxPadTop + allTermLines.length * lineHeight + termsBoxPadBottom;

  pdf.setDrawColor(0);
  pdf.setLineWidth(0.2);
  pdf.rect(margin, y, 170, termsBoxHeight);

  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("TERMS & CONDITIONS", margin + 2, y + 5);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(30);
  let termY = y + termsBoxPadTop;
  allTermLines.forEach((line) => {
    pdf.text(line, margin + 2, termY);
    termY += lineHeight;
  });

  y += termsBoxHeight + 5;

  // Signature section — two blocks, each with a line above the label
  y += 10;

  const sigLineWidth = 70; // width of each signature line
  const leftSigCenter = margin + 42; // center of left half (0-85mm)
  const rightSigCenter = margin + 127; // center of right half (85-170mm)

  pdf.setDrawColor(0);
  pdf.setLineWidth(0.5);

  // Left signature line
  pdf.line(
    leftSigCenter - sigLineWidth / 2,
    y,
    leftSigCenter + sigLineWidth / 2,
    y,
  );
  // Right signature line
  pdf.line(
    rightSigCenter - sigLineWidth / 2,
    y,
    rightSigCenter + sigLineWidth / 2,
    y,
  );

  y += 5; // small gap between line and label

  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  pdf.text("Received by (Customer)", leftSigCenter, y, { align: "center" });
  pdf.text(`Authorized by ${company.company_name}`, rightSigCenter, y, {
    align: "center",
  });

  // Return PDF as buffer
  return Buffer.from(pdf.output("arraybuffer"));
}

export async function sendInvoiceEmail(
  booking: any,
  vehicle: any,
  invoiceData: any,
) {
  const company = await getCompanySettings();
  const invoiceNumber = invoiceData?.invoiceNumber || "N/A";
  const bookingRef = invoiceData?.bookingRef || booking.booking_code || "N/A";
  const customerName =
    invoiceData?.customer?.name || booking.customer_name || "Customer";

  // Generate PDF attachment
  let pdfBuffer: Buffer | null = null;
  try {
    pdfBuffer = await generateInvoicePDF(booking, vehicle, invoiceData);
  } catch (error) {
    console.error("Failed to generate PDF for email:", error);
  }

  const attachments = pdfBuffer
    ? [
        {
          filename: `Invoice-${invoiceData?.invoiceNumber || booking.booking_code}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ]
    : undefined;

  // Simple notification email body — full invoice is in the PDF attachment
  const notificationHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Invoice ${invoiceNumber}</title>
    </head>
    <body style="margin:0;padding:0;background:#f3f4f6;font-family:'Segoe UI',Arial,sans-serif;">
      <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
        
        <!-- Header -->
        <div style="background:linear-gradient(135deg,#1f7668,#1b5f8b);padding:28px 32px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="https://asselfdrive.com/assets/images/ASMOBILITY.jpeg" alt="${company.company_name}" style="width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,0.3);" onerror="this.style.display='none'" />
            <div>
              <h1 style="margin:0;font-size:17px;font-weight:900;color:#fff;letter-spacing:-0.3px;">${company.company_name}</h1>
              <p style="margin:3px 0 0;font-size:9px;color:rgba(255,255,255,0.75);letter-spacing:1.5px;">${company.tagline}</p>
            </div>
          </div>
        </div>

        <!-- Body -->
        <div style="padding:32px;">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:#111;">Hi ${customerName},</p>
          <p style="margin:0 0 20px;font-size:13px;color:#4b5563;line-height:1.6;">Thank you for choosing <strong style="color:#1f7668;">${company.company_name}</strong>. Please find your invoice attached to this email as a PDF document.</p>

          <!-- Invoice summary card -->
          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:18px 20px;margin-bottom:24px;">
            <table style="width:100%;border-collapse:collapse;font-size:12px;">
              <tr>
                <td style="color:#6b7280;padding:4px 0;">Invoice Number</td>
                <td style="text-align:right;font-weight:700;color:#111;padding:4px 0;">${invoiceNumber}</td>
              </tr>
              <tr>
                <td style="color:#6b7280;padding:4px 0;">Booking Reference</td>
                <td style="text-align:right;font-weight:700;color:#111;padding:4px 0;">${bookingRef}</td>
              </tr>
              <tr>
                <td style="color:#6b7280;padding:4px 0;">Vehicle</td>
                <td style="text-align:right;font-weight:700;color:#111;padding:4px 0;">${invoiceData?.vehicle?.name || vehicle?.name || "Vehicle"}</td>
              </tr>
              <tr>
                <td style="color:#6b7280;padding:4px 0;">Grand Total</td>
                <td style="text-align:right;font-weight:800;font-size:14px;color:#1f7668;padding:4px 0;">Rs. ${Number(invoiceData?.grandTotal || invoiceData?.payment?.grandTotal || booking.total_amount || 0).toLocaleString("en-IN")}</td>
              </tr>
            </table>
          </div>

          <p style="margin:0 0 6px;font-size:12px;color:#6b7280;">📎 <strong>The full invoice with all details is attached as a PDF.</strong> Open it to view itemized charges, terms &amp; conditions, and payment breakdown.</p>
        </div>

        <!-- Footer -->
        <div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 32px;text-align:center;">
          <p style="margin:0;font-size:11px;color:#9ca3af;">${company.address}</p>
          <p style="margin:6px 0 0;font-size:11px;color:#9ca3af;">
            <a href="mailto:${company.email}" style="color:#1f7668;text-decoration:none;">${company.email}</a>
            &nbsp;|&nbsp;
            <a href="tel:${company.phone}" style="color:#1f7668;text-decoration:none;">${company.phone}</a>
            &nbsp;|&nbsp;
            <a href="https://${company.website}" style="color:#1f7668;text-decoration:none;">${company.website}</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to: booking.customer_email,
    subject: `Invoice ${invoiceNumber} from ${company.company_name} — Booking ${bookingRef}`,
    html: notificationHtml,
    attachments,
  });
}
