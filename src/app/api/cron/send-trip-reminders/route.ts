import { NextResponse } from 'next/server';
import supabase from '@/lib/supabase';
import { sendBeforeTripReminderEmail } from '@/services/email.service';

export const dynamic = 'force-dynamic';

// This endpoint should be called by a cron job (e.g., Vercel Cron Jobs, GitHub Actions, or external cron service)
// Recommended schedule: Run daily at 9 AM
export async function GET(request: Request) {
  try {
    // Verify cron secret to prevent unauthorized access
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Find bookings that start in 1-3 days and are confirmed/active
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const threeDaysLater = new Date(today);
    threeDaysLater.setDate(threeDaysLater.getDate() + 3);

    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('*, vehicles(name, brand, model)')
      .in('status', ['confirmed', 'active'])
      .gte('start_date', tomorrow.toISOString().split('T')[0])
      .lte('start_date', threeDaysLater.toISOString().split('T')[0]);

    if (error) throw error;

    let sentCount = 0;
    let failedCount = 0;

    for (const booking of bookings || []) {
      if (!booking.customer_email) continue;

      try {
        const vehicle = booking.vehicles || { name: 'Vehicle', brand: '', model: '' };
        await sendBeforeTripReminderEmail(booking, vehicle);
        sentCount++;
      } catch (emailError) {
        console.error(`Failed to send reminder for booking ${booking.id}:`, emailError);
        failedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${bookings?.length || 0} bookings`,
      sent: sentCount,
      failed: failedCount,
    });
  } catch (error) {
    console.error('Trip reminder cron job error:', error);
    return NextResponse.json(
      { error: 'Failed to process trip reminders', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
