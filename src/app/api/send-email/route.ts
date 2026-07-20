import { NextResponse } from 'next/server';
import { sendBookingConfirmedEmail, sendBookingConfirmationEmail, sendBeforeTripReminderEmail, sendAfterTripEmail, sendTripStartedEmail, sendInvoiceEmail } from '@/services/email.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, booking, vehicle, invoiceData } = body;

    console.log('📧 API: Email send request received:', { type, bookingId: booking?.id, email: booking?.customer_email });

    if (!booking || !booking.customer_email) {
      return NextResponse.json({ error: 'Missing booking or customer email' }, { status: 400 });
    }

    let result;
    switch (type) {
      case 'booking_confirmed':
        result = await sendBookingConfirmedEmail(booking, vehicle);
        break;
      case 'booking_confirmation':
        result = await sendBookingConfirmationEmail(booking, vehicle);
        break;
      case 'before_trip_reminder':
        result = await sendBeforeTripReminderEmail(booking, vehicle);
        break;
      case 'after_trip':
        result = await sendAfterTripEmail(booking, vehicle);
        break;
      case 'trip_started':
        result = await sendTripStartedEmail(booking, vehicle);
        break;
      case 'invoice':
        result = await sendInvoiceEmail(booking, vehicle, invoiceData || {});
        break;
      default:
        return NextResponse.json({ error: 'Invalid email type' }, { status: 400 });
    }

    console.log('✅ API: Email sent successfully:', result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('❌ API: Failed to send email:', error);
    return NextResponse.json(
      { error: 'Failed to send email', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
