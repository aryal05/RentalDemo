import { NextResponse } from "next/server";
import {
  sendBookingConfirmedEmail,
  sendBookingConfirmationEmail,
  sendBeforeTripReminderEmail,
  sendAfterTripEmail,
  sendTripStartedEmail,
  sendInvoiceEmail,
} from "@/services/email.service";
import { createClient } from "@supabase/supabase-js";
import {
  getBookingDocumentBundle,
  recordBookingDocumentDeliveries,
} from "@/lib/booking-documents";

const createServerSupabase = (request: Request) => {
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const authorization = request.headers.get("authorization");
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    serviceRoleKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global:
        !serviceRoleKey && authorization
          ? { headers: { Authorization: authorization } }
          : undefined,
    },
  );
};

export async function POST(request: Request) {
  try {
    const serverSupabase = createServerSupabase(request);
    const { type, booking, vehicle, invoiceData } = await request.json();
    if (!booking || !booking.customer_email)
      return NextResponse.json(
        { error: "Missing booking or customer email" },
        { status: 400 },
      );

    const includeDocuments = type === "trip_started";
    let effectiveBooking = booking;
    let effectiveVehicle = vehicle;
    if (includeDocuments) {
      if (
        !process.env.SUPABASE_SECRET_KEY &&
        !process.env.SUPABASE_SERVICE_ROLE_KEY &&
        !request.headers.get("authorization")
      ) {
        return NextResponse.json(
          {
            error: "Trip document delivery is not configured",
            details:
              "Set SUPABASE_SECRET_KEY (preferred) or SUPABASE_SERVICE_ROLE_KEY for scheduled delivery.",
          },
          { status: 503 },
        );
      }
      if (!booking.id)
        return NextResponse.json(
          { error: "Booking ID is required for trip-start documents" },
          { status: 400 },
        );
      const { data: canonicalBooking, error } = await serverSupabase
        .from("bookings")
        .select("*, vehicles(*)")
        .eq("id", booking.id)
        .maybeSingle();
      if (error || !canonicalBooking)
        return NextResponse.json(
          { error: "Booking not found" },
          { status: 404 },
        );
      effectiveBooking = canonicalBooking;
      effectiveVehicle = canonicalBooking.vehicles || vehicle;
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kathmandu",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      if (
        canonicalBooking.start_date > today ||
        canonicalBooking.end_date < today ||
        !["confirmed", "active"].includes(canonicalBooking.status)
      ) {
        return NextResponse.json(
          {
            error: "Trip has not started",
            details:
              "Trip-start documents are sent only during confirmed or active booking dates.",
          },
          { status: 409 },
        );
      }
      const sentState = canonicalBooking.trip_emails_sent || {};
      if (sentState.trip_started && sentState.trip_documents_processed) {
        return NextResponse.json({
          success: true,
          alreadySent: true,
          attachedDocuments: 0,
          documentsProcessed: true,
        });
      }
    }
    const documentBundle = includeDocuments
      ? await getBookingDocumentBundle(
          serverSupabase,
          effectiveBooking,
          "trip_start",
        )
      : { attachments: [], deliveries: [] };
    const failedDownloads = documentBundle.deliveries.filter(
      (row: any) => row.delivery_status === "failed",
    );
    if (includeDocuments && failedDownloads.length > 0) {
      await recordBookingDocumentDeliveries(
        serverSupabase,
        failedDownloads,
        false,
      );
      return NextResponse.json(
        {
          error: "Vehicle documents could not be attached",
          details: failedDownloads
            .map((row: any) => `${row.document_name}: ${row.error_message}`)
            .join("; "),
        },
        { status: 502 },
      );
    }
    let result: any;
    switch (type) {
      case "booking_confirmed":
        result = await sendBookingConfirmedEmail(
          effectiveBooking,
          effectiveVehicle,
          documentBundle.attachments,
        );
        break;
      case "booking_confirmation":
        result = await sendBookingConfirmationEmail(
          effectiveBooking,
          effectiveVehicle,
          documentBundle.attachments,
        );
        break;
      case "before_trip_reminder":
        result = await sendBeforeTripReminderEmail(
          effectiveBooking,
          effectiveVehicle,
        );
        break;
      case "after_trip":
        result = await sendAfterTripEmail(effectiveBooking, effectiveVehicle);
        break;
      case "trip_started":
        result = await sendTripStartedEmail(
          effectiveBooking,
          effectiveVehicle,
          documentBundle.attachments,
        );
        break;
      case "invoice":
        result = await sendInvoiceEmail(
          effectiveBooking,
          effectiveVehicle,
          invoiceData || {},
        );
        break;
      default:
        return NextResponse.json(
          { error: "Invalid email type" },
          { status: 400 },
        );
    }

    if (documentBundle.deliveries.length > 0) {
      await recordBookingDocumentDeliveries(
        serverSupabase,
        documentBundle.deliveries,
        result?.success !== false,
      );
    }
    if (result?.success === false)
      throw new Error(
        String(result.error || "Email provider rejected the message"),
      );
    const documentsProcessed = documentBundle.deliveries.every(
      (row: any) => row.delivery_status === "sent",
    );
    let trackingSaved = true;
    let trackingError: string | null = null;
    if (type === "trip_started") {
      const sentAt = new Date().toISOString();
      const currentState = effectiveBooking.trip_emails_sent || {};
      const { error: rpcError } = await serverSupabase.rpc(
        "set_booking_trip_emails_sent",
        {
          p_booking_id: effectiveBooking.id,
          p_emails_sent: {
            ...currentState,
            trip_started: currentState.trip_started || sentAt,
            ...(documentsProcessed ? { trip_documents_processed: sentAt } : {}),
          },
        },
      );
      if (rpcError) {
        trackingSaved = false;
        trackingError = rpcError.message;
        console.error(
          "Trip-start email sent but tracking could not be saved:",
          rpcError,
        );
      }
      if (effectiveBooking.status === "confirmed") {
        const { error: statusError } = await serverSupabase.rpc(
          "set_booking_status",
          {
            p_booking_id: effectiveBooking.id,
            p_status: "active",
          },
        );
        if (statusError)
          console.error(
            "Trip email sent but status was not updated:",
            statusError,
          );
      }
    }
    return NextResponse.json({
      success: true,
      data: result,
      attachedDocuments: documentBundle.attachments.length,
      failedDocuments: documentBundle.deliveries.filter(
        (row: any) => row.delivery_status === "failed",
      ).length,
      documentsProcessed,
      trackingSaved,
      trackingError,
    });
  } catch (error) {
    console.error("Email API failed:", error);
    return NextResponse.json(
      {
        error: "Failed to send email",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
