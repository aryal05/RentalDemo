import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  sendTripStartedEmail,
  sendAfterTripEmail,
} from "@/services/email.service";
import {
  getBookingDocumentBundle,
  recordBookingDocumentDeliveries,
} from "@/lib/booking-documents";

export const dynamic = "force-dynamic";

const serverSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const kathmanduDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

async function saveTripEmailTracking(
  bookingId: string,
  emailsSent: Record<string, string>,
) {
  const { error } = await serverSupabase.rpc("set_booking_trip_emails_sent", {
    p_booking_id: bookingId,
    p_emails_sent: emailsSent,
  });
  if (error) throw error;
}

async function deliverTripStart(booking: any, vehicle: any) {
  const emailsSent = booking.trip_emails_sent || {};
  if (emailsSent.trip_started && emailsSent.trip_documents_processed)
    return false;

  const documentBundle = emailsSent.trip_documents_processed
    ? { attachments: [], deliveries: [] }
    : await getBookingDocumentBundle(serverSupabase, booking, "trip_start");
  const failedDownloads = documentBundle.deliveries.filter(
    (row: any) => row.delivery_status === "failed",
  );
  if (failedDownloads.length > 0) {
    await recordBookingDocumentDeliveries(
      serverSupabase,
      failedDownloads,
      false,
    );
    throw new Error(
      `Could not attach ${failedDownloads.length} vehicle document(s)`,
    );
  }
  const result = await sendTripStartedEmail(
    booking,
    vehicle,
    documentBundle.attachments,
  );
  const sent = result?.success !== false;
  await recordBookingDocumentDeliveries(
    serverSupabase,
    documentBundle.deliveries,
    sent,
  );
  if (!sent)
    throw new Error(
      String(result?.error || "Trip-start email provider rejected the message"),
    );

  const documentsComplete = documentBundle.deliveries.every(
    (row: any) => row.delivery_status === "sent",
  );
  const sentAt = new Date().toISOString();
  await saveTripEmailTracking(booking.id, {
    ...emailsSent,
    trip_started: emailsSent.trip_started || sentAt,
    ...(documentsComplete ? { trip_documents_processed: sentAt } : {}),
  });
  return true;
}

// This endpoint should be called by a cron job daily (e.g., Vercel Cron, GitHub Actions)
// It automatically sends trip-started and trip-completed emails based on booking dates
// Scheduled at 18:30 UTC, which is 00:15 Nepal time on the trip-start date.
export async function GET(request: Request) {
  try {
    if (
      !process.env.SUPABASE_SECRET_KEY &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      return NextResponse.json(
        {
          error: "A Supabase server secret is required",
          details:
            "The scheduled job needs server-only access to protected vehicle documents.",
        },
        { status: 503 },
      );
    }
    // Verify cron secret to prevent unauthorized access
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = kathmanduDate();
    let tripStartSent = 0;
    let tripCompleteSent = 0;
    let tripStartFailed = 0;
    let tripCompleteFailed = 0;
    let statusUpdated = 0;

    // ──────────────────────────────────────────────
    // 1. TRIP STARTED EMAILS
    // Find bookings where start_date === today and status is 'confirmed'
    // ──────────────────────────────────────────────
    const { data: startingBookings, error: startErr } = await serverSupabase
      .from("bookings")
      .select("*, vehicles(name, brand, model)")
      .eq("start_date", today)
      .eq("status", "confirmed");

    if (startErr) {
      console.error("Error fetching starting bookings:", startErr);
    }

    for (const booking of startingBookings || []) {
      // Update status to active
      await serverSupabase
        .from("bookings")
        .update({ status: "active" })
        .eq("id", booking.id);
      statusUpdated++;

      if (!booking.customer_email) continue;

      try {
        const vehicle = booking.vehicles || {
          name: "Vehicle",
          brand: "",
          model: "",
        };
        if (await deliverTripStart(booking, vehicle)) tripStartSent++;
      } catch (emailError) {
        console.error(
          `Failed to send trip started email for booking ${booking.id}:`,
          emailError,
        );
        tripStartFailed++;
      }
    }

    // ──────────────────────────────────────────────
    // 2. TRIP COMPLETED EMAILS
    // Find bookings where end_date < today and status is 'active'
    // ──────────────────────────────────────────────
    const { data: completedBookings, error: completeErr } = await serverSupabase
      .from("bookings")
      .select("*, vehicles(name, brand, model)")
      .lt("end_date", today)
      .eq("status", "active");

    if (completeErr) {
      console.error("Error fetching completed bookings:", completeErr);
    }

    for (const booking of completedBookings || []) {
      // Update status to completed
      await serverSupabase
        .from("bookings")
        .update({ status: "completed" })
        .eq("id", booking.id);
      statusUpdated++;

      // Check if trip_completed email was already sent
      const emailsSent = booking.trip_emails_sent || {};
      if (emailsSent.trip_completed) continue;

      if (!booking.customer_email) continue;

      try {
        const vehicle = booking.vehicles || {
          name: "Vehicle",
          brand: "",
          model: "",
        };
        await sendAfterTripEmail(booking, vehicle);
        tripCompleteSent++;

        // Mark email as sent
        await saveTripEmailTracking(booking.id, {
          ...emailsSent,
          trip_completed: new Date().toISOString(),
        });
      } catch (emailError) {
        console.error(
          `Failed to send trip completed email for booking ${booking.id}:`,
          emailError,
        );
        tripCompleteFailed++;
      }
    }

    // ──────────────────────────────────────────────
    // 3. Also handle bookings that should have been activated earlier (catch-up)
    // Find current trips that still need their start email or document delivery.
    // ──────────────────────────────────────────────
    const { data: missedActive } = await serverSupabase
      .from("bookings")
      .select("*, vehicles(name, brand, model)")
      .lte("start_date", today)
      .gte("end_date", today)
      .in("status", ["confirmed", "active"]);

    for (const booking of missedActive || []) {
      if (booking.status === "confirmed") {
        await serverSupabase
          .from("bookings")
          .update({ status: "active" })
          .eq("id", booking.id);
        statusUpdated++;
      }

      if (booking.customer_email) {
        try {
          const vehicle = booking.vehicles || {
            name: "Vehicle",
            brand: "",
            model: "",
          };
          if (await deliverTripStart(booking, vehicle)) tripStartSent++;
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
      tripCompleteEmails: {
        sent: tripCompleteSent,
        failed: tripCompleteFailed,
      },
    });
  } catch (error) {
    console.error("Auto trip emails cron error:", error);
    return NextResponse.json(
      {
        error: "Failed to process auto trip emails",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
