import { NextResponse } from 'next/server';
import supabase from '@/lib/supabase';
import { sendTripStartedEmail, sendAfterTripEmail } from '@/services/email.service';

export const dynamic = 'force-dynamic';

// This endpoint should be called by a cron job daily (e.g., Vercel Cron, GitHub Actions)
// It automatically sends trip-started and trip-completed emails based on booking dates
// Recommended schedule: Run daily at 8 AM Nepal time
export async function GET(request: Request) {
  try {
    // Verify cron secret to prevent unauthorized access
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const today = new Date().toISOString().split('T')[0];
    let tripStartSent = 0;
    let tripCompleteSent = 0;
    let tripStartFailed = 0;
    let tripCompleteFailed = 0;
    let statusUpdated = 0;

    // ──────────────────────────────────────────────
    // 1. TRIP STARTED EMAILS
    // Find bookings where start_date === today and status is 'confirmed'
    // ──────────────────────────────────────────────
    const { data: startingBookings, error: startErr } = await supabase
      .from('bookings')
      .select('*, vehicles(name, brand, model)')
      .eq('start_date', today)
      .eq('status', 'confirmed');

    if (startErr) {
      console.error('Error fetching starting bookings:', startErr);
    }

    for (const booking of startingBookings || []) {
      // Update status to active
      await supabase.from('bookings').update({ status: 'active' }).eq('id', booking.id);
      statusUpdated++;

      // Check if trip_started email was already sent
      const emailsSent = booking.trip_emails_sent || {};
      if (emailsSent.trip_started) continue;

      if (!booking.customer_email) continue;

      try {
        const vehicle = booking.vehicles || { name: 'Vehicle', brand: '', model: '' };
        await sendTripStartedEmail(booking, vehicle);
        tripStartSent++;

        // Mark email as sent
        await supabase.from('bookings').update({
          trip_emails_sent: { ...emailsSent, trip_started: new Date().toISOString() }
        }).eq('id', booking.id);
      } catch (emailError) {
        console.error(`Failed to send trip started email for booking ${booking.id}:`, emailError);
        tripStartFailed++;
      }
    }

    // ──────────────────────────────────────────────
    // 2. TRIP COMPLETED EMAILS
    // Find bookings where end_date < today and status is 'active'
    // ──────────────────────────────────────────────
    const { data: completedBookings, error: completeErr } = await supabase
      .from('bookings')
      .select('*, vehicles(name, brand, model)')
      .lt('end_date', today)
      .eq('status', 'active');

    if (completeErr) {
      console.error('Error fetching completed bookings:', completeErr);
    }

    for (const booking of completedBookings || []) {
      // Update status to completed
      await supabase.from('bookings').update({ status: 'completed' }).eq('id', booking.id);
      statusUpdated++;

      // Check if trip_completed email was already sent
      const emailsSent = booking.trip_emails_sent || {};
      if (emailsSent.trip_completed) continue;

      if (!booking.customer_email) continue;

      try {
        const vehicle = booking.vehicles || { name: 'Vehicle', brand: '', model: '' };
        await sendAfterTripEmail(booking, vehicle);
        tripCompleteSent++;

        // Mark email as sent
        await supabase.from('bookings').update({
          trip_emails_sent: { ...emailsSent, trip_completed: new Date().toISOString() }
        }).eq('id', booking.id);
      } catch (emailError) {
        console.error(`Failed to send trip completed email for booking ${booking.id}:`, emailError);
        tripCompleteFailed++;
      }
    }

    // ──────────────────────────────────────────────
    // 3. Also handle bookings that should have been activated earlier (catch-up)
    // Find confirmed bookings where start_date <= today and end_date >= today
    // ──────────────────────────────────────────────
    const { data: missedActive } = await supabase
      .from('bookings')
      .select('*, vehicles(name, brand, model)')
      .lte('start_date', today)
      .gte('end_date', today)
      .eq('status', 'confirmed');

    for (const booking of missedActive || []) {
      await supabase.from('bookings').update({ status: 'active' }).eq('id', booking.id);
      statusUpdated++;

      const emailsSent = booking.trip_emails_sent || {};
      if (!emailsSent.trip_started && booking.customer_email) {
        try {
          const vehicle = booking.vehicles || { name: 'Vehicle', brand: '', model: '' };
          await sendTripStartedEmail(booking, vehicle);
          tripStartSent++;
          await supabase.from('bookings').update({
            trip_emails_sent: { ...emailsSent, trip_started: new Date().toISOString() }
          }).eq('id', booking.id);
        } catch {
          tripStartFailed++;
        }
      }
    }

    return NextResponse.json({
      success: true,
      date: today,
      statusUpdated,
      tripStartEmails: { sent: tripStartSent, failed: tripStartFailed },
      tripCompleteEmails: { sent: tripCompleteSent, failed: tripCompleteFailed },
    });
  } catch (error) {
    console.error('Auto trip emails cron error:', error);
    return NextResponse.json(
      { error: 'Failed to process auto trip emails', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
