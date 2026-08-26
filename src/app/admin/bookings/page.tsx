"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  validateNepalPhone,
  validateEmail,
  validateName,
  validateLocation,
  validateNotPastDate,
  validateDateRange,
  calculateAutoDiscount,
} from "@/lib/validations";
import { useToast } from "@/components/Toast";
import Invoice from "@/components/Invoice";
import VehicleInspection from "@/components/admin/VehicleInspection";
import {
  sendBookingConfirmedEmail,
  sendBookingConfirmationEmail,
} from "@/services/email.service";
import {
  calculateBookingReschedule,
  calculateCancellation,
  cancellationRemark,
} from "@/lib/booking-finance";

const panel =
  "rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none";
const heading = "text-[20px] font-extrabold tracking-[-0.02em]";
const STATUS_OPTIONS = ["pending", "confirmed", "active", "completed"];
const TYPE_OPTIONS = [""];
const PAID_OPTIONS = ["", "Yes", "No"];
const fmtNpr = (v: number) => `NPR ${Number(v || 0).toLocaleString()}`;
const saveTripEmailTracking = async (
  bookingId: string,
  emailsSent: Record<string, string>,
) => {
  const { error } = await supabase.rpc("set_booking_trip_emails_sent", {
    p_booking_id: bookingId,
    p_emails_sent: emailsSent,
  });
  if (error) throw error;
};
const saveBookingStatus = async (bookingId: string, status: string) => {
  const rpcResult = await supabase.rpc("set_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
  });
  if (!rpcResult.error) return rpcResult.data;

  const rpcMissing =
    rpcResult.error.code === "PGRST202" ||
    rpcResult.error.code === "42883" ||
    rpcResult.error.message?.toLowerCase().includes("function");
  if (!rpcMissing) throw rpcResult.error;

  const fallback = await supabase
    .from("bookings")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", bookingId)
    .select("id, status")
    .single();
  if (fallback.error) throw fallback.error;
  return fallback.data;
};
const nepalToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const sendEmailApi = async (payload: Record<string, any>) => {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  const response = await fetch("/api/send-email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(result.details || result.error || "Email delivery failed");
  return result;
};
const sendTripStartIfDue = async (booking: any, vehicle?: any) => {
  const today = nepalToday();
  if (
    !booking?.id ||
    !booking.customer_email ||
    booking.start_date > today ||
    booking.end_date < today ||
    !["confirmed", "active"].includes(booking.status)
  )
    return null;
  return sendEmailApi({ type: "trip_started", booking, vehicle });
};
const fmtDate = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "—";
const fmtDt = (d: string) =>
  d
    ? new Date(d).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const inp =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f7668] dark:border-white/10 dark:bg-white/5 dark:text-slate-100";

const Field = ({ label, value }: { label: string; value: string }) => (
  <article className="rounded-xl border border-slate-200/90 bg-white/70 px-3 py-2 dark:border-white/10 dark:bg-slate-900/40">
    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
      {label}
    </p>
    <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
      {value || "-"}
    </p>
  </article>
);

const statusCls = (s: string) => {
  const base = "rounded-full px-2.5 py-1 text-xs font-semibold";
  if (s === "confirmed")
    return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300`;
  if (s === "pending")
    return `${base} bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300`;
  if (s === "cancelled")
    return `${base} bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300`;
  if (s === "completed")
    return `${base} bg-slate-200 text-slate-700 dark:bg-slate-500/30 dark:text-slate-200`;
  if (s === "active")
    return `${base} bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300`;
  return `${base} bg-slate-100 text-slate-600`;
};

const statusSelectCls = (s: string) => {
  const base =
    "w-[140px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none transition";
  if (s === "confirmed")
    return `${base} border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/20 dark:text-emerald-200`;
  if (s === "pending")
    return `${base} border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/20 dark:text-amber-200`;
  if (s === "cancelled")
    return `${base} border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/20 dark:text-rose-200`;
  if (s === "completed")
    return `${base} border-slate-300 bg-slate-200 text-slate-800 dark:border-slate-400/30 dark:bg-slate-500/25 dark:text-slate-200`;
  return `${base} border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/5`;
};

const paymentPill = (s: string) => {
  const base =
    "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]";
  const k = String(s || "").toLowerCase();
  if (k === "completed" || k === "paid")
    return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300`;
  if (k === "partial")
    return `${base} bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300`;
  if (k === "pending")
    return `${base} bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300`;
  if (k === "failed" || k === "expired")
    return `${base} bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300`;
  return `${base} bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200`;
};

const remainingDuePill = (remaining: number) => {
  const base =
    "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]";
  const rem = Number(remaining) || 0;
  if (rem <= 0)
    return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300`;
  return `${base} bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300`;
};

function buildOccupancy(bookings: any[]) {
  const tiles: any[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    tiles.push({
      weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
      dateLabel: d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      count: bookings.filter(
        (b) =>
          b.start_date <= iso &&
          b.end_date >= iso &&
          !["cancelled", "completed"].includes(b.status),
      ).length,
    });
  }
  return tiles;
}

export default function AdminBookings() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [paidFilter, setPaidFilter] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [paymentDetail, setPaymentDetail] = useState<any>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState<Set<string>>(new Set());
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showCancelled, setShowCancelled] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [billModalState, setBillModalState] = useState<{
    show: boolean;
    booking: any;
  }>({ show: false, booking: null });
  const [savedInvoices, setSavedInvoices] = useState<Record<string, any>>({});
  const [showCustomerEdit, setShowCustomerEdit] = useState(false);
  const [customerEditForm, setCustomerEditForm] = useState<any>({});
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [cancellationBooking, setCancellationBooking] = useState<any>(null);
  const [cancellationDate, setCancellationDate] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");

  // Restore detail view after reload or from global search (?detail=id)
  // Only restore if there's a URL param, NOT from sessionStorage (to prevent auto-redirect on fresh page load)
  useEffect(() => {
    if (typeof window === "undefined" || bookings.length === 0 || detail)
      return;
    const detailId = searchParams?.get("detail");
    if (detailId) {
      const found = bookings.find((b: any) => b.id === detailId);
      if (found) openDetail(found);
    }
    // Clear any stale sessionStorage on fresh load
    sessionStorage.removeItem("adminBookingDetailId");
  }, [bookings, searchParams]);
  const [createForm, setCreateForm] = useState({
    vehicle_id: "",
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    start_date: "",
    end_date: "",
    pickup_time: "10:00",
    driver_option: "self_drive",
    pickup_location: "",
    dropoff_location: "",
    notes: "",
    payment_method: "cash",
    paid_amount: "" as string | number,
    status: "confirmed",
  });
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [showInspection, setShowInspection] = useState(false);
  const [inspectionType, setInspectionType] = useState<
    "before_trip" | "after_trip"
  >("before_trip");
  const [inspectionBooking, setInspectionBooking] = useState<any>(null);
  const [customerProfile, setCustomerProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const perPage = 8;

  const autoUpdateBookingStatus = async (bookings: any[]) => {
    const today = nepalToday();
    const updates: any[] = [];

    bookings.forEach((b) => {
      if (b.status === "cancelled") return;

      const startDate = b.start_date;
      const endDate = b.end_date;
      let newStatus = null;

      if (today >= startDate && today <= endDate && b.status === "confirmed") {
        newStatus = "active";
      } else if (
        today > endDate &&
        ["confirmed", "active"].includes(b.status)
      ) {
        newStatus = "completed";
      }

      const emailsSent = b.trip_emails_sent || {};
      const needsTripStartDelivery =
        today >= startDate &&
        today <= endDate &&
        ["confirmed", "active"].includes(b.status) &&
        !!b.customer_email &&
        (!emailsSent.trip_started || !emailsSent.trip_documents_processed);

      if (newStatus || needsTripStartDelivery) {
        updates.push({
          id: b.id,
          status: newStatus || b.status,
          oldStatus: b.status,
          statusChanged: !!newStatus,
          booking: b,
        });
      }
    });

    if (updates.length > 0) {
      for (const update of updates) {
        if (update.statusChanged) {
          await saveBookingStatus(update.id, update.status);
        }

        // Auto-send trip emails based on status transition
        if (update.booking.customer_email) {
          const emailsSent = update.booking.trip_emails_sent || {};
          const vehicle = update.booking.vehicles || {
            name: "Vehicle",
            brand: "",
            model: "",
          };

          try {
            if (
              update.status === "active" &&
              (!emailsSent.trip_started || !emailsSent.trip_documents_processed)
            ) {
              // Send trip started email
              await sendEmailApi({
                type: "trip_started",
                booking: update.booking,
                vehicle,
              });
              console.log(
                "✅ Auto-sent trip started email for booking:",
                update.id,
              );
            } else if (
              update.status === "completed" &&
              !emailsSent.trip_completed
            ) {
              // Send trip completed email
              await fetch(`${window.location.origin}/api/send-email`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "after_trip",
                  booking: update.booking,
                  vehicle,
                }),
              });
              await saveTripEmailTracking(update.id, {
                ...emailsSent,
                trip_completed: new Date().toISOString(),
              });
              console.log(
                "✅ Auto-sent trip completed email for booking:",
                update.id,
              );
            }
          } catch (emailErr) {
            console.error("Failed to auto-send trip email:", emailErr);
          }
        }
      }
    }

    return updates.length;
  };

  const fetch_ = async (enableAutoUpdate = false) => {
    setLoading(true);
    const { data, error } = await supabase
      .from("bookings")
      .select(
        "*, vehicles(name, brand, category, vehicle_number, primary_image_url, image_url)",
      )
      .order("created_at", { ascending: false });
    if (error)
      console.error("Bookings fetch error:", error.message, error.code, error);

    if (enableAutoUpdate && data && data.length > 0) {
      console.log("Auto-updating booking statuses...");
      await autoUpdateBookingStatus(data);
      const { data: refreshedData } = await supabase
        .from("bookings")
        .select(
          "*, vehicles(name, brand, category, vehicle_number, primary_image_url, image_url)",
        )
        .order("created_at", { ascending: false });
      setBookings(refreshedData || []);
    } else {
      setBookings(data || []);
    }

    setLoading(false);
    return data || [];
  };

  const closeBillModal = () => {
    setBillModalState({ show: false, booking: null });
  };

  const fetchVehicles = async () => {
    setVehiclesLoading(true);
    try {
      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .order("name");

      if (error) {
        console.error("Supabase error:", error);
        throw new Error(error.message);
      }

      console.log("Vehicles loaded:", data?.length || 0, data);
      setVehicles(data || []);
    } catch (err: any) {
      console.error("Error fetching vehicles:", err);
      toast.error(
        "Failed to load vehicles: " + (err.message || "Unknown error"),
      );
    } finally {
      setVehiclesLoading(false);
    }
  };
  useEffect(() => {
    fetch_(true);
  }, []);

  // Open detail view from URL param (from global search)
  useEffect(() => {
    if (typeof window === "undefined" || bookings.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const detailId = params.get("detail");
    if (detailId && !detail) {
      const found = bookings.find((b: any) => b.id === detailId);
      if (found) openDetail(found);
      // Clean URL without reload
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [bookings]);
  useEffect(() => {
    if (showCreate) fetchVehicles();
  }, [showCreate]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate fields with friendly messages + scroll-to-error
    const errs: Record<string, string> = {};
    if (!createForm.vehicle_id) errs.vehicle_id = "Please select a vehicle.";
    const nameV = validateName(createForm.customer_name);
    if (!nameV.valid) errs.customer_name = nameV.message;
    if (!createForm.customer_phone)
      errs.customer_phone = "Please enter the customer phone number.";
    else {
      const pv = validateNepalPhone(createForm.customer_phone);
      if (!pv.valid) errs.customer_phone = pv.message;
    }
    if (createForm.customer_email) {
      const ev = validateEmail(createForm.customer_email);
      if (!ev.valid) errs.customer_email = ev.message;
    }
    if (!createForm.start_date) errs.start_date = "Please choose a start date.";
    else {
      const sv = validateNotPastDate(createForm.start_date);
      if (!sv.valid) errs.start_date = sv.message;
    }
    if (!createForm.end_date) errs.end_date = "Please choose an end date.";
    else if (createForm.start_date) {
      const dv = validateDateRange(createForm.start_date, createForm.end_date);
      if (!dv.valid) errs.end_date = dv.message;
    }
    const pickV = validateLocation(createForm.pickup_location);
    if (!pickV.valid) errs.pickup_location = pickV.message;
    if (createForm.dropoff_location) {
      const dropV = validateLocation(createForm.dropoff_location);
      if (!dropV.valid) errs.dropoff_location = dropV.message;
    }

    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) {
      const order = [
        "vehicle_id",
        "customer_name",
        "customer_phone",
        "customer_email",
        "start_date",
        "end_date",
        "pickup_location",
        "dropoff_location",
      ];
      const firstKey = order.find((k) => errs[k]);
      if (firstKey) {
        const el = document.getElementById(
          `createfield-${firstKey}`,
        ) as HTMLElement | null;
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => {
            try {
              el.focus({ preventScroll: true });
            } catch {}
          }, 250);
        }
        toast.error(errs[firstKey]);
      }
      return;
    }

    setSaving(true);
    try {
      let userId = null;

      if (createForm.customer_email) {
        const { data: existingCustomer } = await supabase
          .from("user_profiles")
          .select("id")
          .eq("email", createForm.customer_email)
          .eq("full_name", createForm.customer_name)
          .single();

        if (existingCustomer) {
          userId = existingCustomer.id;
          if (createForm.customer_phone) {
            await supabase
              .from("user_profiles")
              .update({ phone: createForm.customer_phone })
              .eq("id", existingCustomer.id);
          }
        } else {
          const { data: newProfile } = await supabase
            .from("user_profiles")
            .insert({
              full_name: createForm.customer_name,
              email: createForm.customer_email,
              phone: createForm.customer_phone,
              verification_status: "guest",
              role: "customer",
            })
            .select()
            .single();
          if (newProfile) userId = newProfile.id;
        }
      }

      const selectedVehicle = vehicles.find(
        (v: any) => v.id === createForm.vehicle_id,
      );
      const days = Math.max(
        1,
        Math.ceil(
          (Number(new Date(createForm.end_date)) -
            Number(new Date(createForm.start_date))) /
            (1000 * 60 * 60 * 24),
        ) + 1,
      );
      const pricePerDay = Number(
        selectedVehicle?.price_per_day ||
          selectedVehicle?.pricePerDay ||
          selectedVehicle?.price ||
          0,
      );
      const base = pricePerDay * days;
      const autoDiscount = calculateAutoDiscount(days);
      const serviceFee = 0;
      const total = base - autoDiscount;

      // Combine pickup/dropoff locations with notes
      const combinedNotes = [
        createForm.pickup_location
          ? `Pickup: ${createForm.pickup_location}`
          : "",
        createForm.dropoff_location
          ? `Dropoff: ${createForm.dropoff_location}`
          : "",
        createForm.notes,
      ]
        .filter(Boolean)
        .join(" | ");

      // Get next booking number for sequential booking code
      let bookingCode = `VB-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      try {
        const { data: nextNum, error: numError } = await supabase.rpc(
          "get_next_booking_number",
        );
        if (!numError && nextNum) {
          bookingCode = `VB-${String(nextNum).padStart(4, "0")}`;
        }
      } catch (e) {
        console.log("Could not get sequential booking number, using fallback");
      }

      const { data, error } = await supabase
        .from("bookings")
        .insert({
          booking_code: bookingCode,
          vehicle_id: createForm.vehicle_id,
          customer_name: createForm.customer_name,
          customer_email: createForm.customer_email,
          customer_phone: createForm.customer_phone,
          start_date: createForm.start_date,
          end_date: createForm.end_date,
          pickup_time: createForm.pickup_time,
          driver_option: createForm.driver_option,
          notes: combinedNotes,
          status: createForm.status,
          user_id: userId,
          base_amount: base,
          service_fee: serviceFee,
          total_amount: total,
          tax_amount: 0,
          discount_amount: autoDiscount,
          paid_amount: Number(createForm.paid_amount || 0),
          is_paid: Number(createForm.paid_amount || 0) >= total,
          remaining_amount: total - Number(createForm.paid_amount || 0),
          payment_status:
            Number(createForm.paid_amount || 0) >= total
              ? "completed"
              : "partial",
        })
        .select()
        .single();

      if (error) throw error;

      if (Number(createForm.paid_amount || 0) > 0) {
        await supabase.from("payments").insert({
          booking_id: data.id,
          customer_name: createForm.customer_name,
          customer_email: createForm.customer_email,
          payment_method: createForm.payment_method,
          amount: Number(createForm.paid_amount || 0),
          total_booking_amount: total,
          currency: "NPR",
          status:
            Number(createForm.paid_amount || 0) >= total
              ? "completed"
              : "partial",
          method: createForm.payment_method,
        });
      }

      // Auto-send booking confirmed email when booking is created with confirmed status
      if (
        createForm.customer_email &&
        data &&
        createForm.status === "confirmed"
      ) {
        try {
          await fetch("/api/send-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "booking_confirmed",
              booking: { ...data, customer_name: createForm.customer_name },
              vehicle: selectedVehicle,
            }),
          });
          console.log(
            "✅ Auto-sent booking confirmed email for new booking:",
            data.id,
          );
        } catch (emailErr) {
          console.error(
            "Failed to auto-send booking confirmed email:",
            emailErr,
          );
          // Don't block booking creation because of email failure
        }
      }

      if (data && createForm.status === "confirmed") {
        try {
          const tripResult = await sendTripStartIfDue(
            { ...data, status: "confirmed" },
            selectedVehicle,
          );
          if (tripResult) {
            toast.success(
              `Trip-start email sent with ${tripResult.attachedDocuments || 0} vehicle document(s).`,
            );
          }
        } catch (tripEmailError) {
          console.error("Same-day trip email failed:", tripEmailError);
          toast.warning(
            "Booking created, but the same-day trip email failed. The scheduled job will retry it.",
          );
        }
      }

      setShowCreate(false);
      setCreateForm({
        vehicle_id: "",
        customer_name: "",
        customer_email: "",
        customer_phone: "",
        start_date: "",
        end_date: "",
        pickup_time: "10:00",
        driver_option: "self_drive",
        pickup_location: "",
        dropoff_location: "",
        notes: "",
        payment_method: "cash",
        paid_amount: "" as string | number,
        status: "confirmed",
      });
      setCreateErrors({});
      setVehicleSearch("");
      await fetch_();
      toast.success(
        createForm.customer_email
          ? "Booking created & confirmation email sent!"
          : "Manual booking created successfully!",
      );
    } catch (err: any) {
      toast.error("Failed to create booking: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeBookings = useMemo(
    () => bookings.filter((b: any) => b.status !== "cancelled"),
    [bookings],
  );
  const cancelledBookings = useMemo(
    () => bookings.filter((b: any) => b.status === "cancelled"),
    [bookings],
  );

  const filtered = useMemo(() => {
    const source = showCancelled ? cancelledBookings : activeBookings;
    return source.filter((b: any) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        [
          b.id,
          b.booking_code,
          b.status,
          b.vehicles?.name,
          b.customer_name,
          b.customer_email,
        ].some((f) =>
          String(f || "")
            .toLowerCase()
            .includes(q),
        );
      const matchDate =
        !dateFilter || b.start_date === dateFilter || b.end_date === dateFilter;
      const matchStatus = !statusFilter || b.status === statusFilter;
      const matchType = !typeFilter || b.vehicles?.category === typeFilter;
      const matchPaid =
        !paidFilter || (paidFilter === "Yes" ? b.is_paid : !b.is_paid);
      return matchQ && matchDate && matchStatus && matchType && matchPaid;
    });
  }, [
    activeBookings,
    cancelledBookings,
    showCancelled,
    search,
    dateFilter,
    statusFilter,
    typeFilter,
    paidFilter,
  ]);

  const filteredVehicles = useMemo(() => {
    if (!vehicleSearch) return vehicles;
    const q = vehicleSearch.toLowerCase();
    return vehicles.filter(
      (v: any) =>
        (v.name && v.name.toLowerCase().includes(q)) ||
        (v.brand && v.brand.toLowerCase().includes(q)) ||
        (v.model && v.model.toLowerCase().includes(q)) ||
        (v.category && v.category.toLowerCase().includes(q)) ||
        (v.vehicle_number && v.vehicle_number.toLowerCase().includes(q)),
    );
  }, [vehicles, vehicleSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);
  const activeCount = filtered.filter(
    (b: any) => b.status === "confirmed" || b.status === "active",
  ).length;
  const totalRevenue = filtered.reduce(
    (s: number, b: any) => s + Number(b.total_amount || 0),
    0,
  );
  const totalPaid = filtered.reduce(
    (s: number, b: any) =>
      s + Math.min(Number(b.paid_amount || 0), Number(b.total_amount || 0)),
    0,
  );
  const totalRemaining = filtered.reduce(
    (s: number, b: any) =>
      s + Math.max(0, Number(b.total_amount || 0) - Number(b.paid_amount || 0)),
    0,
  );
  const hasFilters = dateFilter || statusFilter || typeFilter || paidFilter;
  const occupancy = useMemo(() => buildOccupancy(bookings), [bookings]);

  const clearFilters = () => {
    setDateFilter("");
    setStatusFilter("");
    setTypeFilter("");
    setPaidFilter("");
    setPage(1);
  };
  const openCancellation = (booking: any) => {
    setCancellationBooking(booking);
    const today = new Date().toISOString().slice(0, 10);
    setCancellationDate(
      today < booking.start_date
        ? booking.start_date
        : today > booking.end_date
          ? booking.end_date
          : today,
    );
    setCancellationReason("");
  };

  const confirmCancellation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellationBooking || !cancellationDate) return;
    setSaving(true);
    try {
      const preview = calculateCancellation(
        cancellationBooking,
        cancellationDate,
      );
      const { data, error } = await supabase.rpc("cancel_booking_prorated", {
        p_booking_id: cancellationBooking.id,
        p_cancellation_date: cancellationDate,
        p_reason: cancellationReason || null,
      });
      if (error) {
        // Safe fallback for deployments where the migration has not yet been applied.
        const { error: updateError } = await supabase
          .from("bookings")
          .update({
            status: "cancelled",
            cancellation_date: cancellationDate,
            cancelled_at: new Date().toISOString(),
            cancellation_reason: cancellationReason || null,
            used_days: preview.usedDays,
            original_base_amount:
              cancellationBooking.original_base_amount ??
              cancellationBooking.base_amount,
            original_discount_amount:
              cancellationBooking.original_discount_amount ??
              cancellationBooking.discount_amount,
            original_total_amount:
              cancellationBooking.original_total_amount ??
              cancellationBooking.total_amount,
            base_amount: preview.baseAmount,
            discount_amount: preview.discountAmount,
            total_amount: preview.totalAmount,
            remaining_amount: preview.remainingAmount,
            refund_due: preview.refundDue,
            is_paid: preview.paidAmount >= preview.totalAmount,
            payment_status:
              preview.paidAmount >= preview.totalAmount
                ? "completed"
                : preview.paidAmount > 0
                  ? "partial"
                  : "pending",
          })
          .eq("id", cancellationBooking.id);
        if (updateError)
          throw new Error(
            `${updateError.message}. Apply supabase/booking_cancellation_vendor_documents.sql first.`,
          );
        const { data: savedInvoice } = await supabase
          .from("booking_invoices")
          .select("invoice_data")
          .eq("booking_id", cancellationBooking.id)
          .maybeSingle();
        if (savedInvoice?.invoice_data) {
          const invoiceData = savedInvoice.invoice_data;
          invoiceData.lineItems = (invoiceData.lineItems || []).map(
            (item: any, index: number) =>
              index === 0
                ? {
                    ...item,
                    qty: `${preview.usedDays} Days`,
                    rate: preview.dailyRate,
                  }
                : item,
          );
          invoiceData.payment = {
            ...invoiceData.payment,
            subtotal: preview.baseAmount,
            discount: preview.discountAmount,
            grandTotal: preview.totalAmount,
            remarks: `Cancelled on ${cancellationDate} after ${preview.usedDays} rental day(s).`,
          };
          await supabase
            .from("booking_invoices")
            .update({
              invoice_data: invoiceData,
              updated_at: new Date().toISOString(),
            })
            .eq("booking_id", cancellationBooking.id);
        }
      }
      setCancellationBooking(null);
      const fresh = await fetch_();
      if (detail?.id === cancellationBooking.id)
        setDetail(
          fresh.find((b: any) => b.id === cancellationBooking.id) ||
            data ||
            null,
        );
      toast.success(
        `Booking cancelled. Final bill: ${fmtNpr(preview.totalAmount)} for ${preview.usedDays} day(s).${preview.refundDue > 0 ? ` Refund due: ${fmtNpr(preview.refundDue)}.` : ""}`,
      );
    } catch (err: any) {
      toast.error("Cancellation failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };
  const updateStatus = async (id: string, status: string) => {
    try {
      console.log(`Updating booking ${id} to status: ${status}`);

      await saveBookingStatus(id, status);

      console.log(`Status updated successfully for booking ${id}`);

      // Auto-send email based on status change
      const booking = bookings.find((b: any) => b.id === id);
      if (booking?.customer_email) {
        const vehicle = booking.vehicles || {
          name: "Vehicle",
          brand: "",
          model: "",
        };
        const emailsSent = booking.trip_emails_sent || {};

        try {
          if (status === "confirmed") {
            // Auto-send booking confirmed email
            await fetch("/api/send-email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "booking_confirmed",
                booking,
                vehicle,
              }),
            });
            toast.success("Booking confirmed & email sent automatically");
            console.log("✅ Auto-sent confirmed email");

            const tripResult = await sendTripStartIfDue(
              { ...booking, status: "confirmed" },
              vehicle,
            );
            if (tripResult) {
              toast.success(
                `Trip-start email sent with ${tripResult.attachedDocuments || 0} document(s) attached.`,
              );
            }

            // Also create invoice
            try {
              await supabase.from("invoices").insert({
                booking_id: booking.id,
                customer_name: booking.customer_name,
                total_amount: booking.total_amount,
                status: "pending",
              });
            } catch (err) {
              console.log("Invoice creation skipped or failed:", err);
            }
          } else if (
            status === "active" &&
            (!emailsSent.trip_started || !emailsSent.trip_documents_processed)
          ) {
            // Auto-send trip started email
            await sendEmailApi({
              type: "trip_started",
              booking,
              vehicle,
            });
            toast.success("Status set to Active & trip started email sent");
            console.log("✅ Auto-sent trip started email");
          } else if (status === "completed" && !emailsSent.trip_completed) {
            // Auto-send trip completed email
            await fetch("/api/send-email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ type: "after_trip", booking, vehicle }),
            });
            await saveTripEmailTracking(id, {
              ...emailsSent,
              trip_completed: new Date().toISOString(),
            });
            toast.success("Trip completed & thank you email sent");
            console.log("✅ Auto-sent trip completed email");
          }
        } catch (emailErr) {
          console.error("Auto email send error:", emailErr);
          // Don't block status update because of email failure
        }
      } else if (status === "confirmed" && booking) {
        // Still create invoice even without email
        try {
          await supabase.from("invoices").insert({
            booking_id: booking.id,
            customer_name: booking.customer_name,
            total_amount: booking.total_amount,
            status: "pending",
          });
        } catch (err) {
          console.log("Invoice creation skipped or failed:", err);
        }
      }

      const fresh = await fetch_();
      const updatedBooking = fresh.find((b: any) => b.id === id);
      if (detail?.id === id) {
        setDetail(updatedBooking || null);
        console.log("Detail view updated:", updatedBooking?.status);
      }

      toast.success(
        `Booking status updated to ${updatedBooking?.status || status}.`,
      );
      console.log("Status update completed and data refreshed");
    } catch (err: any) {
      console.error("Update status error:", err);
      toast.error("Error updating status: " + err.message);
    }
  };
  const handleDelete = async (id: string) => {
    if (!confirm("Delete this booking permanently?")) return;
    await supabase.from("bookings").delete().eq("id", id);
    if (detail?.id === id) setDetail(null);
    await fetch_();
  };

  const cancellationModal =
    cancellationBooking &&
    (() => {
      const preview = calculateCancellation(
        cancellationBooking,
        cancellationDate || cancellationBooking.start_date,
      );
      return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={confirmCancellation}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1a2228]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold">Cancel booking</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {cancellationBooking.booking_code} -{" "}
                  {cancellationBooking.vehicles?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellationBooking(null)}
                className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <label className="mt-5 block space-y-1">
              <span className="text-xs font-semibold">Cancellation date</span>
              <input
                type="date"
                required
                min={cancellationBooking.start_date}
                max={cancellationBooking.end_date}
                value={cancellationDate}
                onChange={(e) => setCancellationDate(e.target.value)}
                className={inp}
              />
            </label>
            <label className="mt-3 block space-y-1">
              <span className="text-xs font-semibold">Reason / remark</span>
              <textarea
                rows={3}
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                className={inp}
                placeholder="Optional cancellation reason"
              />
            </label>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs dark:border-rose-500/30 dark:bg-rose-500/10 sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Charged days</p>
                <p className="font-bold">
                  {preview.usedDays} / {preview.originalDays}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Final total</p>
                <p className="font-bold">{fmtNpr(preview.totalAmount)}</p>
              </div>
              <div>
                <p className="text-slate-500">Balance due</p>
                <p className="font-bold">{fmtNpr(preview.remainingAmount)}</p>
              </div>
              <div>
                <p className="text-slate-500">Refund due</p>
                <p className="font-bold text-rose-600">
                  {fmtNpr(preview.refundDue)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              The bill, saved invoice, revenue, and vendor payable will use this
              prorated amount.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Cancelling..." : "Confirm cancellation"}
              </button>
              <button
                type="button"
                onClick={() => setCancellationBooking(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-white/10"
              >
                Keep booking
              </button>
            </div>
          </form>
        </div>
      );
    })();

  // Parse pickup/dropoff from notes field
  const parseLocationsFromNotes = (notes: string) => {
    const pickup = notes?.match(/Pickup:\s*([^|]+)/)?.[1]?.trim() || "";
    const dropoff = notes?.match(/Dropoff:\s*([^|]+)/)?.[1]?.trim() || "";
    const otherNotes =
      notes
        ?.replace(/Pickup:\s*[^|]+\s*\|?\s*/g, "")
        .replace(/Dropoff:\s*[^|]+\s*\|?\s*/g, "")
        .trim() || "";
    return { pickup, dropoff, otherNotes };
  };

  const openEditModal = (b: any) => {
    const { pickup, dropoff, otherNotes } = parseLocationsFromNotes(
      b.notes || "",
    );
    setEditForm({
      id: b.id,
      customer_name: b.customer_name || "",
      customer_email: b.customer_email || "",
      customer_phone: b.customer_phone || "",
      start_date: b.start_date || "",
      end_date: b.end_date || "",
      pickup_time: b.pickup_time || "10:00",
      driver_option: b.driver_option || "self_drive",
      pickup_location: pickup || b.pickup_location || "",
      dropoff_location: dropoff || "",
      notes: otherNotes,
      status: b.status || "pending",
      paid_amount: b.paid_amount || 0,
    });
    setShowEdit(true);
  };

  const handleEditBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.id) return;
    setSaving(true);
    try {
      if (
        !editForm.start_date ||
        !editForm.end_date ||
        editForm.end_date < editForm.start_date
      ) {
        throw new Error("End date must be on or after the start date.");
      }
      // Combine pickup/dropoff locations with notes
      const combinedNotes = [
        editForm.pickup_location ? `Pickup: ${editForm.pickup_location}` : "",
        editForm.dropoff_location
          ? `Dropoff: ${editForm.dropoff_location}`
          : "",
        editForm.notes,
      ]
        .filter(Boolean)
        .join(" | ");

      const paidAmount =
        editForm.paid_amount === "" ? 0 : Number(editForm.paid_amount) || 0;
      const originalBooking =
        detail?.id === editForm.id
          ? detail
          : bookings.find((booking: any) => booking.id === editForm.id);
      if (!originalBooking)
        throw new Error("Could not load the original booking for repricing.");
      const pricing = calculateBookingReschedule(
        { ...originalBooking, paid_amount: paidAmount },
        editForm.start_date,
        editForm.end_date,
      );
      const totalAmount = pricing.totalAmount;
      const isPaid = paidAmount >= totalAmount;
      const tripEmails = { ...(originalBooking.trip_emails_sent || {}) };
      if (editForm.start_date !== originalBooking.start_date) {
        delete tripEmails.trip_started;
        delete tripEmails.trip_documents_processed;
      }

      const { error } = await supabase
        .from("bookings")
        .update({
          customer_name: editForm.customer_name,
          customer_email: editForm.customer_email,
          customer_phone: editForm.customer_phone,
          start_date: editForm.start_date,
          end_date: editForm.end_date,
          pickup_time: editForm.pickup_time,
          driver_option: editForm.driver_option,
          notes: combinedNotes,
          status: editForm.status,
          base_amount: pricing.baseAmount,
          discount_amount: pricing.discountAmount,
          total_amount: totalAmount,
          paid_amount: paidAmount,
          remaining_amount: pricing.remainingAmount,
          refund_due: pricing.refundDue,
          is_paid: isPaid,
          payment_status: isPaid
            ? "completed"
            : paidAmount > 0
              ? "partial"
              : "pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", editForm.id);

      if (error) throw error;

      if (editForm.start_date !== originalBooking.start_date) {
        try {
          await saveTripEmailTracking(editForm.id, tripEmails);
        } catch (trackingError) {
          console.error("Could not reset trip-email schedule:", trackingError);
          toast.warning(
            "Booking price was updated, but the trip-email schedule could not be reset. Run the latest Supabase migration.",
          );
        }
      }

      const { data: savedInvoice } = await supabase
        .from("booking_invoices")
        .select("invoice_data")
        .eq("booking_id", editForm.id)
        .maybeSingle();
      if (savedInvoice?.invoice_data) {
        const invoiceData = { ...savedInvoice.invoice_data };
        invoiceData.lineItems = [...(invoiceData.lineItems || [])];
        if (invoiceData.lineItems[0])
          invoiceData.lineItems[0] = {
            ...invoiceData.lineItems[0],
            qty: `${pricing.newDays} Days`,
            rate: pricing.dailyRate,
          };
        invoiceData.payment = {
          ...(invoiceData.payment || {}),
          subtotal: pricing.baseAmount,
          discount: pricing.discountAmount,
          grandTotal: totalAmount,
          paid: paidAmount,
          remarks: `Booking dates updated to ${editForm.start_date} through ${editForm.end_date} (${pricing.newDays} day(s)).`,
        };
        await supabase
          .from("booking_invoices")
          .update({
            invoice_data: invoiceData,
            updated_at: new Date().toISOString(),
          })
          .eq("booking_id", editForm.id);
        setSavedInvoices((previous) => ({
          ...previous,
          [editForm.id]: invoiceData,
        }));
      }
      await Promise.all([
        supabase
          .from("invoices")
          .update({
            rental_duration: pricing.newDays,
            rental_charges: pricing.baseAmount,
            discount_amount: pricing.discountAmount,
            subtotal: pricing.baseAmount,
            grand_total: totalAmount,
            amount_paid: paidAmount,
            outstanding_balance: pricing.remainingAmount,
            updated_at: new Date().toISOString(),
          })
          .eq("booking_id", editForm.id),
        supabase
          .from("payments")
          .update({ total_booking_amount: totalAmount })
          .eq("booking_id", editForm.id),
      ]);

      const nepalToday = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kathmandu",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      const tripStartsNow =
        editForm.start_date <= nepalToday &&
        editForm.end_date >= nepalToday &&
        ["confirmed", "active"].includes(editForm.status) &&
        !!editForm.customer_email &&
        (!tripEmails.trip_started || !tripEmails.trip_documents_processed);
      if (tripStartsNow) {
        try {
          await sendEmailApi({
            type: "trip_started",
            booking: {
              ...originalBooking,
              id: editForm.id,
              customer_email: editForm.customer_email,
            },
            vehicle: originalBooking.vehicles,
          });
        } catch (emailError) {
          console.error("Rescheduled trip-start email failed:", emailError);
          toast.warning(
            "Booking repriced, but the trip-start email could not be sent now. The automatic job will retry it.",
          );
        }
      }
      setShowEdit(false);
      setEditForm({});
      await fetch_();
      // Refresh detail view if open
      if (detail) {
        const { data: updatedBooking } = await supabase
          .from("bookings")
          .select(
            "*, vehicles:vehicle_id(name, brand, category, vehicle_number, primary_image_url)",
          )
          .eq("id", editForm.id)
          .single();
        if (updatedBooking) setDetail(updatedBooking);
      }
      toast.success(
        `Booking updated to ${pricing.newDays} day(s). New total: ${fmtNpr(totalAmount)}; remaining: ${fmtNpr(pricing.remainingAmount)}.`,
      );
    } catch (err: any) {
      toast.error("Failed to update booking: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const openBillModal = async (b: any) => {
    // Priority: 1) In-memory saved edits, 2) Database booking_invoices table, 3) Generate fresh
    if (savedInvoices[b.id]) {
      setBillModalState({ show: true, booking: savedInvoices[b.id] });
      return;
    }

    // Try loading from database
    try {
      const { data: invoiceRow } = await supabase
        .from("booking_invoices")
        .select("invoice_data")
        .eq("booking_id", b.id)
        .maybeSingle();
      if (invoiceRow?.invoice_data) {
        setSavedInvoices((prev) => ({
          ...prev,
          [b.id]: invoiceRow.invoice_data,
        }));
        setBillModalState({ show: true, booking: invoiceRow.invoice_data });
        return;
      }
    } catch {}

    const days =
      b.status === "cancelled" && b.used_days
        ? Number(b.used_days)
        : b.start_date && b.end_date
          ? Math.max(
              1,
              Math.ceil(
                (Number(new Date(b.end_date)) -
                  Number(new Date(b.start_date))) /
                  86400000,
              ) + 1,
            )
          : 1;
    const ratePerDay =
      days > 0 ? Number(b.base_amount || b.total_amount || 0) / days : 0;

    // Parse pickup/dropoff from notes
    const pickupLoc =
      b.notes?.match(/Pickup:\s*([^|]+)/)?.[1]?.trim() ||
      b.pickup_location ||
      "Kathmandu";
    const dropoffLoc =
      b.notes?.match(/Dropoff:\s*([^|]+)/)?.[1]?.trim() || pickupLoc;

    // Get next invoice number from database
    let invoiceNumber = `INV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    try {
      const { data: nextNum, error } = await supabase.rpc(
        "get_next_invoice_number",
      );
      if (!error && nextNum) {
        invoiceNumber = `INV-${String(nextNum).padStart(4, "0")}`;
      }
    } catch (e) {
      console.log("Could not get sequential invoice number, using fallback");
    }

    const invoiceData = {
      _bookingId: b.id,
      invoiceNumber,
      bookingRef: b.booking_code || b.id?.slice(0, 12),
      issueDate: new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
      customer: {
        name: b.customer_name || "",
        contact: b.customer_phone || "",
        address: "Kathmandu, Nepal",
        dob: "",
        license: "",
      },
      vehicle: {
        name: b.vehicles?.name || "Vehicle",
        plateNo: b.vehicles?.vehicle_number || "",
        type: `${b.vehicles?.category || "Sedan"} | Automatic`,
        color: "Blue",
        seat: "5 Seater",
      },
      booking: {
        pickup: `${b.start_date} — ${b.pickup_time || "10:00 AM"} (${pickupLoc})`,
        dropoff: `${b.end_date} — 6:00 PM (${dropoffLoc})`,
        location: pickupLoc,
        purpose: "Trip",
        driveType:
          b.driver_option === "with_driver" ? "With Driver" : "Self Drive",
        rentalType: "Inside Valley",
      },
      lineItems: [
        {
          description: `${b.vehicles?.name || "Vehicle"} Rental`,
          qty: `${days} Days`,
          rate: ratePerDay,
        },
      ],
      payment: {
        subtotal: b.base_amount || b.total_amount || 0,
        discount: b.discount_amount || 0,
        grandTotal: b.total_amount || 0,
        status: b.is_paid ? "Paid" : b.paid_amount > 0 ? "Partial" : "Unpaid",
        method:
          paymentDetail?.payment_method || paymentDetail?.method || "Cash",
        paid: b.paid_amount || 0,
        remarks:
          cancellationRemark(b) ||
          (b.is_paid
            ? "Paid in full"
            : b.paid_amount > 0
              ? `Partial paid. Remaining: NPR ${(b.total_amount - b.paid_amount).toLocaleString()}`
              : "Payment pending"),
      },
    };

    setBillModalState({ show: true, booking: invoiceData });
  };

  const openDetail = async (b: any) => {
    setDetail(b);
    if (typeof window !== "undefined")
      sessionStorage.setItem("adminBookingDetailId", b.id);
    setReceiptUrl(null);
    setPaymentDetail(null);

    // Check booking's payment_receipt_url first
    if (b.payment_receipt_url) {
      console.log("Found receipt URL in booking:", b.payment_receipt_url);
      setReceiptUrl(b.payment_receipt_url);
    }

    try {
      console.log("Fetching payment for booking:", b.id);
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("booking_id", b.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.log("No payment record found for booking:", b.id);
      } else {
        console.log("Payment record found:", data);
        setPaymentDetail(data);

        // Use receipt_url from payment record if available
        if (data?.receipt_url) {
          console.log("Found receipt URL in payment record:", data.receipt_url);
          setReceiptUrl(data.receipt_url);
        }
      }

      // Fallback: Try to list files from storage if no receipt_url found yet
      if (!b.payment_receipt_url && (!data || !data?.receipt_url)) {
        try {
          console.log(
            "Trying to list receipts from storage for booking:",
            b.id,
          );
          const { data: files, error: listError } = await supabase.storage
            .from("payment-receipts")
            .list(`receipts/${b.id}`);

          if (!listError && files && files.length > 0) {
            // Get the most recent file
            const sortedFiles = files.sort(
              (a: any, b: any) =>
                new Date(b.created_at || 0).getTime() -
                new Date(a.created_at || 0).getTime(),
            );
            const { data: urlData } = supabase.storage
              .from("payment-receipts")
              .getPublicUrl(`receipts/${b.id}/${sortedFiles[0].name}`);

            if (urlData?.publicUrl) {
              console.log("Found receipt in storage:", urlData.publicUrl);
              setReceiptUrl(urlData.publicUrl);
            }
          }
        } catch (storageErr) {
          console.log("Storage fallback error:", storageErr);
        }
      }
    } catch (err) {
      console.log("Error fetching payment:", err);
    }
  };

  useEffect(() => {
    if (!detail) {
      setCustomerProfile(null);
      return;
    }
    const fetchProfile = async () => {
      setLoadingProfile(true);
      try {
        if (detail.user_id) {
          const { data } = await supabase
            .from("user_profiles")
            .select("*")
            .eq("id", detail.user_id)
            .maybeSingle();
          if (data) {
            setCustomerProfile(data);
            setLoadingProfile(false);
            return;
          }
        }
        if (detail.customer_email) {
          const { data } = await supabase
            .from("user_profiles")
            .select("*")
            .eq("email", detail.customer_email)
            .maybeSingle();
          if (data) {
            setCustomerProfile(data);
            setLoadingProfile(false);
            return;
          }
        }
        if (detail.customer_phone) {
          const { data } = await supabase
            .from("user_profiles")
            .select("*")
            .ilike(
              "phone",
              `%${detail.customer_phone.replace(/[\s\-\+]/g, "")}%`,
            )
            .maybeSingle();
          if (data) {
            setCustomerProfile(data);
            setLoadingProfile(false);
            return;
          }
        }
        setCustomerProfile(null);
      } catch {
        setCustomerProfile(null);
      }
      setLoadingProfile(false);
    };
    fetchProfile();
  }, [detail?.id]);

  const openCustomerEdit = (profile: any, booking: any) => {
    setCustomerEditForm({
      id: profile?.id || null,
      full_name: profile?.full_name || booking?.customer_name || "",
      email: profile?.email || booking?.customer_email || "",
      phone: profile?.phone || booking?.customer_phone || "",
      gender: profile?.gender || "",
      date_of_birth: profile?.date_of_birth || "",
      address: profile?.address || "",
      city: profile?.city || "",
      country: profile?.country || "Nepal",
      license_number: profile?.license_number || "",
      license_expiry: profile?.license_expiry || "",
      citizenship_number: profile?.citizenship_number || "",
      document_type: profile?.document_type || "",
      document_number: profile?.document_number || "",
    });
    setShowCustomerEdit(true);
  };

  const handleSaveCustomerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerEditForm.full_name?.trim()) {
      toast.warning("Full name is required");
      return;
    }
    setSavingCustomer(true);
    try {
      const profileData = {
        full_name: customerEditForm.full_name.trim(),
        email: customerEditForm.email?.trim() || null,
        phone: customerEditForm.phone?.trim() || null,
        gender: customerEditForm.gender || null,
        date_of_birth: customerEditForm.date_of_birth || null,
        address: customerEditForm.address?.trim() || null,
        city: customerEditForm.city?.trim() || null,
        country: customerEditForm.country?.trim() || null,
        license_number: customerEditForm.license_number?.trim() || null,
        license_expiry: customerEditForm.license_expiry || null,
        citizenship_number: customerEditForm.citizenship_number?.trim() || null,
        document_type: customerEditForm.document_type || null,
        document_number: customerEditForm.document_number?.trim() || null,
      };

      if (customerEditForm.id) {
        // Update existing profile
        const { error } = await supabase
          .from("user_profiles")
          .update(profileData)
          .eq("id", customerEditForm.id);
        if (error) throw error;
      } else {
        // Create new profile for guest customer
        const { data: newProfile, error } = await supabase
          .from("user_profiles")
          .insert({
            ...profileData,
            role: "customer",
            verification_status: "pending",
          })
          .select()
          .single();
        if (error) throw error;
        // Link booking to this new profile
        if (detail?.id && newProfile) {
          await supabase
            .from("bookings")
            .update({ user_id: newProfile.id })
            .eq("id", detail.id);
        }
      }

      // Also update booking's customer fields
      if (detail?.id) {
        await supabase
          .from("bookings")
          .update({
            customer_name: profileData.full_name,
            customer_email: profileData.email,
            customer_phone: profileData.phone,
          })
          .eq("id", detail.id);
      }

      setShowCustomerEdit(false);
      // Refresh detail and customer profile
      const fresh = await fetch_();
      const updatedBooking = fresh.find((x: any) => x.id === detail?.id);
      if (updatedBooking) setDetail(updatedBooking);
      toast.success("Customer details updated successfully!");
    } catch (err: any) {
      toast.error("Failed to update customer: " + err.message);
    } finally {
      setSavingCustomer(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-10 w-10 border-[3px] border-[#2c766e] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  /* ─── Detail Page ─── */
  if (detail) {
    const b = detail;
    const custName = b.customer_name || "N/A";
    const custEmail = b.customer_email || "-";
    const custPhone = b.customer_phone || "-";
    const vehName = b.vehicles?.name || "N/A";
    const vehType = b.vehicles?.category || b.vehicles?.brand || "-";
    const isPaid =
      b.is_paid ||
      b.payment_status === "completed" ||
      Number(b.paid_amount || 0) > 0;
    const payStatus = b.payment_status || (isPaid ? "paid" : "unpaid");
    const driverLabel = String(b.driver_option || "self_drive").includes("with")
      ? "With Driver"
      : "Self Drive";

    // Properly calculate amounts
    const baseAmount = Number(b.base_amount || 0);
    const taxAmount = Number(b.tax_amount || 0);
    const discountAmount = Number(b.discount_amount || 0);
    const totalAmount = Number(
      b.total_amount || baseAmount + taxAmount - discountAmount,
    );
    const paidAmount = Number(b.paid_amount || 0);
    const remainingAmount = Math.max(0, totalAmount - paidAmount);
    const editPricing =
      showEdit &&
      editForm.start_date &&
      editForm.end_date &&
      editForm.end_date >= editForm.start_date
        ? calculateBookingReschedule(
            { ...b, paid_amount: Number(editForm.paid_amount || 0) },
            editForm.start_date,
            editForm.end_date,
          )
        : null;

    // Parse pickup/dropoff from notes
    const pickupLoc =
      b.notes?.match(/Pickup:\s*([^|]+)/)?.[1]?.trim() ||
      b.pickup_location ||
      "Kathmandu";
    const dropoffLoc = b.notes?.match(/Dropoff:\s*([^|]+)/)?.[1]?.trim() || "";
    const userNotes =
      b.notes
        ?.replace(/Pickup:\s*[^|]+\s*\|?\s*/g, "")
        .replace(/Dropoff:\s*[^|]+\s*\|?\s*/g, "")
        .trim() || "";

    return (
      <div className="space-y-4">
        <div className={`${panel} p-4 sm:p-6`}>
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                setDetail(null);
                if (typeof window !== "undefined")
                  sessionStorage.removeItem("adminBookingDetailId");
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <span className="material-symbols-outlined text-[16px]">
                west
              </span>{" "}
              Back to Bookings
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Status:
              </span>
              <select
                value={b.status}
                onChange={(e) => updateStatus(b.id, e.target.value)}
                className={statusSelectCls(b.status)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
                {b.status === "cancelled" && (
                  <option value="cancelled">Cancelled</option>
                )}
              </select>
              {b.status !== "cancelled" && (
                <button
                  onClick={() => openCancellation(b)}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Cancel booking
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            {/* Main */}
            <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5 xl:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                    Booking Detail Page
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                    {b.booking_code || b.id?.slice(0, 8)}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {custName} · {vehName}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2 text-right">
                  <span className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300">
                    {vehType}
                  </span>
                  <span className={paymentPill(payStatus)}>
                    {isPaid ? "Paid" : "Unpaid"}
                  </span>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    <span className="material-symbols-outlined text-[16px] align-middle mr-1">
                      info
                    </span>
                    Booking Information
                  </h4>
                  <button
                    onClick={() => openCustomerEdit(customerProfile, b)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-100 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-200 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      edit
                    </span>{" "}
                    Edit Customer
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Customer" value={custName} />
                  <Field label="Customer Email" value={custEmail} />
                  <Field label="Customer Phone" value={custPhone} />
                  <Field label="Vehicle" value={vehName} />
                  <Field label="Pickup Location" value={pickupLoc} />
                  <Field
                    label="Dropoff Location"
                    value={dropoffLoc || "Same as pickup"}
                  />
                  <Field label="Driver Option" value={driverLabel} />
                  <Field label="Date From" value={b.start_date || "-"} />
                  <Field label="Date To" value={b.end_date || "-"} />
                  <Field label="Pickup Time" value={b.pickup_time || "10:00"} />
                  <Field label="Payment" value={isPaid ? "Yes" : "No"} />
                  <Field label="Total" value={fmtNpr(totalAmount)} />
                  <Field label="Base Amount" value={fmtNpr(baseAmount)} />
                  {taxAmount > 0 && (
                    <Field label="Tax" value={fmtNpr(taxAmount)} />
                  )}
                  {discountAmount > 0 && (
                    <Field
                      label="Discount"
                      value={`-${fmtNpr(discountAmount)}`}
                    />
                  )}
                  {b.coupon_code && (
                    <Field label="Coupon Code" value={b.coupon_code} />
                  )}
                </div>
              </div>

              {/* Payment Receipt Section */}
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                    Payment Info
                  </h4>
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEditModal(b)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        edit
                      </span>{" "}
                      Edit Payment
                    </button>
                    {remainingAmount > 0 && (
                      <button
                        onClick={async () => {
                          await supabase
                            .from("bookings")
                            .update({
                              payment_status: "completed",
                              is_paid: true,
                              paid_amount: totalAmount,
                              remaining_amount: 0,
                            })
                            .eq("id", b.id);
                          const fresh = await fetch_();
                          setDetail(
                            fresh.find((x: any) => x.id === b.id) || null,
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          check_circle
                        </span>{" "}
                        Collect Due {fmtNpr(remainingAmount)}
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <Field
                    label="Payment Status"
                    value={
                      b.payment_status || (isPaid ? "completed" : "unpaid")
                    }
                  />
                  <Field
                    label="Payment Method"
                    value={
                      paymentDetail?.payment_method ||
                      paymentDetail?.method ||
                      "Not specified"
                    }
                  />
                  <Field label="Total Amount" value={fmtNpr(totalAmount)} />
                  <Field label="Paid Amount" value={fmtNpr(paidAmount)} />
                  <Field
                    label="Remaining Amount"
                    value={fmtNpr(remainingAmount)}
                  />
                </div>

                {/* Payment Record from Payments Table */}
                {paymentDetail && (
                  <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/30 dark:bg-blue-500/10">
                    <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-2">
                      <span className="material-symbols-outlined text-[14px] align-middle mr-1">
                        receipt
                      </span>
                      Payment Record #{paymentDetail.id?.slice(0, 8)}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                      <div>
                        <span className="text-slate-500">Method:</span>{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {paymentDetail.payment_method ||
                            paymentDetail.method ||
                            "Not specified"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Amount:</span>{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          NPR {Number(paymentDetail.amount).toLocaleString()}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Status:</span>{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {paymentDetail.status}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Date:</span>{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {fmtDt(paymentDetail.created_at)}
                        </strong>
                      </div>
                    </div>

                    {(paymentDetail.receipt_url || receiptUrl) && (
                      <div className="mt-2 pt-2 border-t border-blue-200">
                        <p className="text-xs font-bold text-blue-700 mb-1">
                          Uploaded Receipt:
                        </p>
                        <a
                          href={paymentDetail.receipt_url || receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block max-w-[200px]"
                        >
                          <img
                            src={paymentDetail.receipt_url || receiptUrl}
                            alt="Payment receipt"
                            className="w-full max-h-[150px] rounded-lg border border-blue-300 object-contain bg-white"
                            onError={(e: any) => {
                              e.target.style.display = "none";
                              e.target.parentElement.innerHTML =
                                '<span class="text-xs text-blue-600 p-2 block">Image failed to load. <a href="' +
                                (paymentDetail.receipt_url || receiptUrl) +
                                '" target="_blank" class="underline">Try direct link</a></span>';
                            }}
                          />
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Show receipt from booking if no payment record but receipt exists */}
                {!paymentDetail && receiptUrl && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-2">
                      <span className="material-symbols-outlined text-[14px] align-middle mr-1">
                        receipt
                      </span>
                      Uploaded Payment Receipt
                    </p>
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block max-w-[200px]"
                    >
                      <img
                        src={receiptUrl}
                        alt="Payment receipt"
                        className="w-full max-h-[150px] rounded-lg border border-emerald-300 object-contain bg-white"
                        onError={(e: any) => {
                          e.target.style.display = "none";
                          e.target.parentElement.innerHTML =
                            '<span class="text-xs text-emerald-600 p-2 block">Image failed to load. <a href="' +
                            receiptUrl +
                            '" target="_blank" class="underline">Try direct link</a></span>';
                        }}
                      />
                    </a>
                  </div>
                )}

                {/* Mark as Paid/Unpaid buttons */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {!isPaid ? (
                    <button
                      onClick={async () => {
                        await supabase
                          .from("bookings")
                          .update({
                            payment_status: "completed",
                            is_paid: true,
                            paid_amount: b.total_amount,
                            remaining_amount: 0,
                          })
                          .eq("id", b.id);
                        const fresh = await fetch_();
                        setDetail(
                          fresh.find((x: any) => x.id === b.id) || null,
                        );
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      <span className="material-symbols-outlined text-[14px] align-middle mr-1">
                        payments
                      </span>{" "}
                      Mark as Paid (Cash)
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        await supabase
                          .from("bookings")
                          .update({
                            payment_status: "unpaid",
                            is_paid: false,
                            paid_amount: 0,
                            remaining_amount: b.total_amount,
                          })
                          .eq("id", b.id);
                        const fresh = await fetch_();
                        setDetail(
                          fresh.find((x: any) => x.id === b.id) || null,
                        );
                      }}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                    >
                      <span className="material-symbols-outlined text-[14px] align-middle mr-1">
                        money_off
                      </span>{" "}
                      Mark as Unpaid
                    </button>
                  )}
                </div>
              </div>

              {/* User Notes */}
              {userNotes && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-400/30 dark:bg-amber-500/10">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                    User Notes / Message
                  </p>
                  <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                    {userNotes}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => openBillModal(b)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1f7668] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54]"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    receipt_long
                  </span>{" "}
                  Generate Bill
                </button>
                <button
                  onClick={() => {
                    setInspectionBooking(b);
                    setShowInspection(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    checklist
                  </span>{" "}
                  Inspection
                </button>
                <button
                  onClick={async () => {
                    if (!b.customer_email) {
                      toast.error("No email address for this customer");
                      return;
                    }
                    try {
                      const vehicle = b.vehicles || {
                        name: "Vehicle",
                        brand: "",
                        model: "",
                      };
                      const emailType =
                        b.status === "confirmed"
                          ? "booking_confirmed"
                          : "booking_confirmation";
                      const response = await fetch("/api/send-email", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          type: emailType,
                          booking: b,
                          vehicle,
                        }),
                      });
                      const result = await response.json();
                      if (result.success) {
                        toast.success("Email sent successfully");
                        // Mark email as sent for this booking
                        setEmailSent((prev: Set<string>) =>
                          new Set(prev).add(b.id),
                        );
                      } else {
                        toast.error("Failed to send email");
                      }
                    } catch (error) {
                      console.error("Failed to send email:", error);
                      toast.error("Failed to send email");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-purple-300 bg-purple-50 px-3 py-2 text-sm font-semibold text-purple-700 transition hover:bg-purple-100 dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-300"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    email
                  </span>{" "}
                  {emailSent.has(b.id) ? "Resend Email" : "Send Email"}
                </button>
                {b.status === "completed" && (
                  <button
                    onClick={async () => {
                      if (!b.customer_email) {
                        toast.error("No email address for this customer");
                        return;
                      }
                      try {
                        const vehicle = b.vehicles || {
                          name: "Vehicle",
                          brand: "",
                          model: "",
                        };
                        const response = await fetch("/api/send-email", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            type: "after_trip",
                            booking: b,
                            vehicle,
                          }),
                        });
                        const result = await response.json();
                        if (result.success) {
                          toast.success("After trip email sent successfully");
                        } else {
                          toast.error("Failed to send email");
                        }
                      } catch (error) {
                        console.error(
                          "Failed to send after trip email:",
                          error,
                        );
                        toast.error("Failed to send email");
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-sm font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      send
                    </span>{" "}
                    Send After Trip Email
                  </button>
                )}
                <button
                  onClick={async () => {
                    if (!b.customer_email) {
                      toast.error("No email address for this customer");
                      return;
                    }
                    try {
                      // Get or generate invoice data
                      let invoicePayload = savedInvoices[b.id];
                      if (!invoicePayload) {
                        try {
                          const { data: invoiceRow } = await supabase
                            .from("booking_invoices")
                            .select("invoice_data")
                            .eq("booking_id", b.id)
                            .maybeSingle();
                          if (invoiceRow?.invoice_data)
                            invoicePayload = invoiceRow.invoice_data;
                        } catch {}
                      }
                      if (!invoicePayload) {
                        // Generate fresh invoice data
                        const days =
                          b.status === "cancelled" && b.used_days
                            ? Number(b.used_days)
                            : b.start_date && b.end_date
                              ? Math.max(
                                  1,
                                  Math.ceil(
                                    (Number(new Date(b.end_date)) -
                                      Number(new Date(b.start_date))) /
                                      86400000,
                                  ) + 1,
                                )
                              : 1;
                        const ratePerDay =
                          days > 0
                            ? Number(b.base_amount || b.total_amount || 0) /
                              days
                            : 0;
                        invoicePayload = {
                          invoiceNumber: `INV-${b.booking_code?.replace("VB-", "") || Date.now().toString(36).toUpperCase().slice(-6)}`,
                          issueDate: new Date().toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }),
                          customer: {
                            name: b.customer_name,
                            contact: b.customer_phone,
                          },
                          lineItems: [
                            {
                              description: `${b.vehicles?.name || "Vehicle"} Rental`,
                              qty: `${days} Days`,
                              rate: ratePerDay,
                            },
                          ],
                          payment: {
                            subtotal: b.base_amount || b.total_amount || 0,
                            discount: b.discount_amount || 0,
                            grandTotal: b.total_amount || 0,
                            paid: b.paid_amount || 0,
                            remarks:
                              cancellationRemark(b) ||
                              (b.is_paid
                                ? "Paid in full"
                                : b.paid_amount > 0
                                  ? `Partial paid. Remaining: NPR ${(b.total_amount - b.paid_amount).toLocaleString()}`
                                  : "Payment pending"),
                          },
                        };
                      }
                      const vehicle = b.vehicles || {
                        name: "Vehicle",
                        brand: "",
                        model: "",
                      };
                      const response = await fetch("/api/send-email", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          type: "invoice",
                          booking: b,
                          vehicle,
                          invoiceData: invoicePayload,
                        }),
                      });
                      const result = await response.json();
                      if (result.success) {
                        toast.success("Invoice sent to " + b.customer_email);
                      } else {
                        toast.error("Failed to send invoice email");
                      }
                    } catch (error) {
                      console.error("Failed to send invoice email:", error);
                      toast.error("Failed to send invoice email");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    forward_to_inbox
                  </span>{" "}
                  Send Invoice Email
                </button>
                <button
                  onClick={() => openEditModal(b)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    edit
                  </span>{" "}
                  Edit Booking
                </button>
                <button
                  onClick={() => handleDelete(b.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    delete
                  </span>{" "}
                  Delete Booking
                </button>
              </div>

              {/* ── Customer Details Section ── */}
              <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-indigo-800 dark:text-indigo-200">
                    <span className="material-symbols-outlined text-[16px] align-middle mr-1">
                      person
                    </span>
                    Customer Details
                  </h4>
                  <button
                    onClick={() => openCustomerEdit(customerProfile, b)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-100 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-200 dark:border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:bg-indigo-500/30"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      edit
                    </span>{" "}
                    Edit Customer
                  </button>
                </div>
                {loadingProfile ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Loading customer profile...
                  </p>
                ) : customerProfile ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                      <Field
                        label="Full Name"
                        value={customerProfile.full_name || custName}
                      />
                      <Field
                        label="Email"
                        value={customerProfile.email || custEmail}
                      />
                      <Field
                        label="Phone"
                        value={customerProfile.phone || custPhone}
                      />
                      <Field
                        label="Gender"
                        value={customerProfile.gender || "-"}
                      />
                      <Field
                        label="Date of Birth"
                        value={customerProfile.date_of_birth || "-"}
                      />
                      <Field
                        label="Address"
                        value={
                          customerProfile.address ||
                          [customerProfile.city, customerProfile.country]
                            .filter(Boolean)
                            .join(", ") ||
                          "-"
                        }
                      />
                      <Field
                        label="License Number"
                        value={
                          customerProfile.license_number ||
                          customerProfile.document_number ||
                          "-"
                        }
                      />
                      <Field
                        label="Citizenship Number"
                        value={customerProfile.citizenship_number || "-"}
                      />
                    </div>
                    {/* Document Images */}
                    {(customerProfile.license_front_url ||
                      customerProfile.license_back_url ||
                      customerProfile.citizenship_front_url ||
                      customerProfile.citizenship_back_url ||
                      customerProfile.document_front_url ||
                      customerProfile.document_back_url) && (
                      <div className="mt-2">
                        <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-2">
                          Documents
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {(customerProfile.license_front_url ||
                            customerProfile.document_front_url) && (
                            <a
                              href={
                                customerProfile.license_front_url ||
                                customerProfile.document_front_url
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group"
                            >
                              <img
                                src={
                                  customerProfile.license_front_url ||
                                  customerProfile.document_front_url
                                }
                                alt="License Front"
                                className="h-28 w-full rounded-lg border border-indigo-200 object-cover transition group-hover:scale-[1.02]"
                              />
                              <p className="mt-1 text-[10px] font-semibold text-indigo-600 text-center">
                                License Front
                              </p>
                            </a>
                          )}
                          {(customerProfile.license_back_url ||
                            customerProfile.document_back_url) && (
                            <a
                              href={
                                customerProfile.license_back_url ||
                                customerProfile.document_back_url
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group"
                            >
                              <img
                                src={
                                  customerProfile.license_back_url ||
                                  customerProfile.document_back_url
                                }
                                alt="License Back"
                                className="h-28 w-full rounded-lg border border-indigo-200 object-cover transition group-hover:scale-[1.02]"
                              />
                              <p className="mt-1 text-[10px] font-semibold text-indigo-600 text-center">
                                License Back
                              </p>
                            </a>
                          )}
                          {customerProfile.citizenship_front_url && (
                            <a
                              href={customerProfile.citizenship_front_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group"
                            >
                              <img
                                src={customerProfile.citizenship_front_url}
                                alt="Citizenship Front"
                                className="h-28 w-full rounded-lg border border-indigo-200 object-cover transition group-hover:scale-[1.02]"
                              />
                              <p className="mt-1 text-[10px] font-semibold text-indigo-600 text-center">
                                Citizenship Front
                              </p>
                            </a>
                          )}
                          {customerProfile.citizenship_back_url && (
                            <a
                              href={customerProfile.citizenship_back_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group"
                            >
                              <img
                                src={customerProfile.citizenship_back_url}
                                alt="Citizenship Back"
                                className="h-28 w-full rounded-lg border border-indigo-200 object-cover transition group-hover:scale-[1.02]"
                              />
                              <p className="mt-1 text-[10px] font-semibold text-indigo-600 text-center">
                                Citizenship Back
                              </p>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    <Field label="Customer Name" value={custName} />
                    <Field label="Email" value={custEmail} />
                    <Field label="Phone" value={custPhone} />
                    <p className="col-span-2 text-[11px] text-slate-400">
                      No registered customer profile found. Details shown from
                      booking record.
                    </p>
                  </div>
                )}
              </div>
            </article>

            {/* Sidebar */}
            <aside className="space-y-3">
              <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5">
                <h4 className="text-sm font-extrabold">Trip Summary</h4>
                <div className="mt-3 grid grid-cols-1 gap-2 text-xs">
                  <Field label="Booking Code" value={b.booking_code || "-"} />
                  <Field label="Booking ID" value={b.id || "-"} />
                  <Field label="Status" value={b.status} />
                  <Field label="Created" value={fmtDt(b.created_at)} />
                  <Field label="Last Updated" value={fmtDt(b.updated_at)} />
                  <Field label="Currency" value={b.currency || "NPR"} />
                  {b.status === "cancelled" && (
                    <Field label="Cancellation" value={cancellationRemark(b)} />
                  )}
                  {Number(b.refund_due || 0) > 0 && (
                    <Field label="Refund Due" value={fmtNpr(b.refund_due)} />
                  )}
                </div>
              </article>
              <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5">
                <h4 className="text-sm font-extrabold">Message</h4>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {userNotes || "No user message recorded for this booking."}
                </p>
              </article>
            </aside>
          </div>
        </div>

        {cancellationModal}

        {/* Edit Drawer in Detail View */}
        {showEdit && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setShowEdit(false)}
            ></div>
            <div className="relative w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1a2228]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-extrabold">
                  Edit {b.booking_code || b.id?.slice(0, 8)}
                </h3>
                <button
                  onClick={() => setShowEdit(false)}
                  className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={handleEditBooking} className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Start Date</span>
                  <input
                    type="date"
                    value={editForm.start_date || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, start_date: e.target.value })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">End Date</span>
                  <input
                    type="date"
                    min={editForm.start_date || undefined}
                    value={editForm.end_date || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, end_date: e.target.value })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Pickup Time</span>
                  <input
                    type="time"
                    value={editForm.pickup_time || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, pickup_time: e.target.value })
                    }
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Driver Option</span>
                  <select
                    value={editForm.driver_option || "self_drive"}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        driver_option: e.target.value,
                      })
                    }
                    className={inp}
                  >
                    <option value="self_drive">Self Drive</option>
                    <option value="with_driver">With Driver</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Pickup Location</span>
                  <input
                    type="text"
                    value={editForm.pickup_location || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pickup_location: e.target.value,
                      })
                    }
                    className={inp}
                    placeholder="Enter pickup location"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Dropoff Location
                  </span>
                  <input
                    type="text"
                    value={editForm.dropoff_location || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        dropoff_location: e.target.value,
                      })
                    }
                    className={inp}
                    placeholder="Enter dropoff location"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Status</span>
                  <select
                    value={editForm.status || "pending"}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value })
                    }
                    className={inp}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Paid Amount (NPR)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={
                      editForm.paid_amount === "" ? "" : editForm.paid_amount
                    }
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        paid_amount:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                    className={inp}
                    placeholder="0"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3 dark:border-white/10 dark:bg-white/5">
                  <div className="text-center">
                    <p className="text-slate-500">Rental Days</p>
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      {editPricing?.newDays || "-"}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-500">Daily Rate</p>
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      {fmtNpr(editPricing?.dailyRate || 0)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-500">Discount</p>
                    <p className="font-bold text-indigo-600">
                      {fmtNpr(editPricing?.discountAmount || 0)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-500">New Total</p>
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      {fmtNpr(editPricing?.totalAmount || 0)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-500">Paid</p>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      NPR {Number(editForm.paid_amount || 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-500">Remaining</p>
                    <p
                      className={`font-bold ${(editPricing?.remainingAmount || 0) > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}
                    >
                      {fmtNpr(editPricing?.remainingAmount || 0)}
                    </p>
                  </div>
                </div>
                {!!editPricing?.refundDue && (
                  <p className="rounded-lg bg-rose-50 p-2 text-xs font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    Refund due after reducing dates:{" "}
                    {fmtNpr(editPricing.refundDue)}
                  </p>
                )}
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Notes</span>
                  <textarea
                    rows={3}
                    value={editForm.notes || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, notes: e.target.value })
                    }
                    className={inp}
                  ></textarea>
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#1f7668] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Customer Edit Drawer */}
        {showCustomerEdit && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setShowCustomerEdit(false)}
            ></div>
            <div className="relative w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1a2228]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold">
                    Edit Customer Details
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update customer info for this booking
                  </p>
                </div>
                <button
                  onClick={() => setShowCustomerEdit(false)}
                  className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <form onSubmit={handleSaveCustomerEdit} className="space-y-3">
                <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                    Personal Info
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        Full Name <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        value={customerEditForm.full_name || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            full_name: e.target.value,
                          })
                        }
                        required
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">Email</span>
                      <input
                        type="email"
                        value={customerEditForm.email || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            email: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">Phone</span>
                      <input
                        type="tel"
                        value={customerEditForm.phone || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            phone: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">Gender</span>
                      <select
                        value={customerEditForm.gender || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            gender: e.target.value,
                          })
                        }
                        className={inp}
                      >
                        <option value="">Select</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        Date of Birth
                      </span>
                      <input
                        type="date"
                        value={customerEditForm.date_of_birth || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            date_of_birth: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">Address</span>
                      <input
                        type="text"
                        value={customerEditForm.address || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            address: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">City</span>
                      <input
                        type="text"
                        value={customerEditForm.city || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            city: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">Country</span>
                      <input
                        type="text"
                        value={customerEditForm.country || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            country: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                  </div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 dark:border-blue-500/20 dark:bg-blue-500/5">
                  <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-2">
                    License Details
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        License Number
                      </span>
                      <input
                        type="text"
                        value={customerEditForm.license_number || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            license_number: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        License Expiry
                      </span>
                      <input
                        type="date"
                        value={customerEditForm.license_expiry || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            license_expiry: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mb-2">
                    Citizenship / ID
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        Citizenship Number
                      </span>
                      <input
                        type="text"
                        value={customerEditForm.citizenship_number || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            citizenship_number: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold">
                        Document Type
                      </span>
                      <select
                        value={customerEditForm.document_type || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            document_type: e.target.value,
                          })
                        }
                        className={inp}
                      >
                        <option value="">Select</option>
                        <option value="citizenship">Citizenship</option>
                        <option value="passport">Passport</option>
                        <option value="national_id">National ID</option>
                      </select>
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold">
                        Document Number
                      </span>
                      <input
                        type="text"
                        value={customerEditForm.document_number || ""}
                        onChange={(e) =>
                          setCustomerEditForm({
                            ...customerEditForm,
                            document_number: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </label>
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingCustomer}
                    className="rounded-xl bg-[#1f7668] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50"
                  >
                    {savingCustomer ? "Saving..." : "Save Customer"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCustomerEdit(false)}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Invoice Modal in Detail View */}
        {billModalState.show && (
          <div className="fixed inset-0 z-[9999] overflow-auto bg-gray-100">
            <div className="min-h-screen">
              <div className="sticky top-0 z-50 bg-white border-b px-4 py-2 flex justify-between items-center">
                <h2 className="text-lg font-bold">Invoice Preview</h2>
                <button
                  onClick={closeBillModal}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded"
                >
                  Close
                </button>
              </div>
              <Invoice
                booking={billModalState.booking}
                onSave={async (updatedInvoice) => {
                  // Save invoice changes to database and persist locally
                  try {
                    console.log("Saving invoice data...", updatedInvoice);
                    const paidAmount = updatedInvoice.payment?.paid || 0;
                    const discountAmount =
                      updatedInvoice.payment?.discount || 0;

                    // Parse qty properly - handles "5 Days", "5", "5.5 Days", etc.
                    const parseQty = (qty: string) => {
                      const match = qty?.match(/^([\d.]+)/);
                      return match ? parseFloat(match[1]) : 0;
                    };

                    // Calculate subtotal from line items
                    const subtotal =
                      updatedInvoice.lineItems?.reduce(
                        (sum: number, item: any) => {
                          const days = parseQty(item.qty);
                          return sum + days * (item.rate || 0);
                        },
                        0,
                      ) || 0;

                    // Grand total = subtotal - discount
                    const grandTotal = subtotal - discountAmount;

                    // Remaining = grand total - paid (should be discounted value)
                    const remainingAmount = Math.max(
                      0,
                      grandTotal - paidAmount,
                    );

                    const bookingId =
                      detail?.id || (updatedInvoice as any)._bookingId;
                    console.log("Booking ID:", bookingId);
                    console.log(
                      "Subtotal:",
                      subtotal,
                      "Discount:",
                      discountAmount,
                      "Grand Total:",
                      grandTotal,
                    );
                    console.log(
                      "Paid:",
                      paidAmount,
                      "Remaining:",
                      remainingAmount,
                    );

                    if (bookingId) {
                      // Extract end_date from dropoff if available (format: "2025-06-25 — 6:00 PM (Location)")
                      let endDateUpdate: string | undefined;
                      const dropoff = updatedInvoice.booking?.dropoff;
                      if (dropoff) {
                        const dateMatch = dropoff.match(/^(\d{4}-\d{2}-\d{2})/);
                        if (dateMatch) {
                          endDateUpdate = dateMatch[1];
                        }
                      }

                      // Determine payment status
                      const isPaid = paidAmount >= grandTotal && grandTotal > 0;
                      const paymentStatus = isPaid
                        ? "completed"
                        : paidAmount > 0
                          ? "partial"
                          : "pending";

                      // Update booking payment info and optionally end_date
                      const updateData: any = {
                        paid_amount: paidAmount,
                        total_amount: grandTotal > 0 ? grandTotal : subtotal,
                        base_amount: subtotal,
                        discount_amount: discountAmount,
                        remaining_amount: remainingAmount,
                        is_paid: isPaid,
                        payment_status: paymentStatus,
                      };

                      if (endDateUpdate) {
                        updateData.end_date = endDateUpdate;
                      }

                      console.log("Updating booking with:", updateData);

                      const { error: bookingError } = await supabase
                        .from("bookings")
                        .update(updateData)
                        .eq("id", bookingId);

                      if (bookingError) {
                        console.error("Error updating booking:", bookingError);
                      }

                      // Persist invoice data to separate table (including terms)
                      const { error: invoiceError } = await supabase
                        .from("booking_invoices")
                        .upsert(
                          {
                            booking_id: bookingId,
                            invoice_data: updatedInvoice,
                            updated_at: new Date().toISOString(),
                          },
                          { onConflict: "booking_id" },
                        );

                      if (invoiceError) {
                        console.error(
                          "Error saving invoice to booking_invoices:",
                          invoiceError,
                        );
                        // Still save locally even if DB fails
                      }

                      setSavedInvoices((prev) => ({
                        ...prev,
                        [bookingId]: updatedInvoice,
                      }));
                      console.log("Invoice saved to local state");
                    }

                    setBillModalState({
                      ...billModalState,
                      booking: updatedInvoice,
                    });
                    toast.success("Invoice saved!");
                    await fetch_();
                    if (detail) {
                      const { data: updatedBooking } = await supabase
                        .from("bookings")
                        .select(
                          "*, vehicles:vehicle_id(name, brand, category, vehicle_number, primary_image_url)",
                        )
                        .eq("id", detail.id)
                        .single();
                      if (updatedBooking) setDetail(updatedBooking);
                    }
                  } catch (err) {
                    console.error("Failed to save invoice changes:", err);
                    toast.error("Failed to save invoice changes.");
                  }
                }}
              />
            </div>
          </div>
        )}

        {/* Inspection Modal - inside detail view */}
        {showInspection && inspectionBooking && (
          <div className="fixed inset-0 z-[9999] overflow-auto bg-slate-100 dark:bg-slate-900">
            <div className="sticky top-0 z-50 bg-white dark:bg-[#1a2228] border-b dark:border-white/10 px-4 py-3 flex items-center justify-between shadow-sm">
              <div>
                <h2 className="text-lg font-bold dark:text-white">
                  Vehicle Inspection
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {inspectionBooking.vehicles?.name || "Vehicle"} —{" "}
                  {inspectionBooking.customer_name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex rounded-lg border border-slate-200 dark:border-white/10 overflow-hidden">
                  <button
                    onClick={() => setInspectionType("before_trip")}
                    className={`px-4 py-2 text-sm font-semibold transition ${inspectionType === "before_trip" ? "bg-blue-500 text-white" : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-50"}`}
                  >
                    Before Trip
                  </button>
                  <button
                    onClick={() => setInspectionType("after_trip")}
                    className={`px-4 py-2 text-sm font-semibold transition ${inspectionType === "after_trip" ? "bg-amber-500 text-white" : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-50"}`}
                  >
                    After Trip
                  </button>
                </div>
                <button
                  onClick={() => {
                    setShowInspection(false);
                    setInspectionBooking(null);
                  }}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 rounded-lg font-semibold text-sm dark:text-white"
                >
                  ✕ Close
                </button>
              </div>
            </div>
            <div className="min-h-screen p-4 sm:p-6">
              {/* Render both inspections but only show the active one - this preserves state */}
              <div
                className={
                  inspectionType === "before_trip" ? "block" : "hidden"
                }
              >
                <VehicleInspection
                  key={`before-${inspectionBooking.id}`}
                  booking={inspectionBooking}
                  inspectionType="before_trip"
                  onComplete={async () => {
                    setShowInspection(false);
                    setInspectionBooking(null);
                    const fresh = await fetch_();
                    if (detail?.id === inspectionBooking.id) {
                      setDetail(
                        fresh.find((b: any) => b.id === inspectionBooking.id) ||
                          null,
                      );
                    }
                  }}
                  onCancel={() => {
                    setShowInspection(false);
                    setInspectionBooking(null);
                  }}
                />
              </div>
              <div
                className={inspectionType === "after_trip" ? "block" : "hidden"}
              >
                <VehicleInspection
                  key={`after-${inspectionBooking.id}`}
                  booking={inspectionBooking}
                  inspectionType="after_trip"
                  onComplete={async () => {
                    setShowInspection(false);
                    setInspectionBooking(null);
                    const fresh = await fetch_();
                    if (detail?.id === inspectionBooking.id) {
                      setDetail(
                        fresh.find((b: any) => b.id === inspectionBooking.id) ||
                          null,
                      );
                    }
                  }}
                  onCancel={() => {
                    setShowInspection(false);
                    setInspectionBooking(null);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
            Bookings
          </p>
          <h2 className={heading}>Booking Management</h2>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54]"
        >
          + Create Booking
        </button>
      </header>

      {/* Active / Cancelled Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setShowCancelled(false)}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${!showCancelled ? "bg-[#1f7668] text-white shadow" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"}`}
        >
          Active Bookings ({activeBookings.length})
        </button>
        <button
          onClick={() => setShowCancelled(true)}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition ${showCancelled ? "bg-rose-600 text-white shadow" : "bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"}`}
        >
          Cancelled ({cancelledBookings.length})
        </button>
      </div>

      <div className={`${panel} p-4 sm:p-5`}>
        <div className="mb-4 flex flex-wrap gap-3">
          <input
            placeholder="Search bookings..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={inp + " w-48"}
          />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className={inp + " w-36"}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inp + " w-32"}
          >
            <option value="">All Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={inp + " w-32"}
          >
            <option value="">All Types</option>
            {[
              ...new Set(
                bookings.map((b: any) => b.vehicles?.category).filter(Boolean),
              ),
            ]
              .sort()
              .map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
          </select>
          <select
            value={paidFilter}
            onChange={(e) => setPaidFilter(e.target.value)}
            className={inp + " w-28"}
          >
            <option value="">Payment</option>
            {PAID_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Active Bookings
            </p>
            <p className="text-lg font-extrabold">{activeCount}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Total Revenue
            </p>
            <p className="text-lg font-extrabold">{fmtNpr(totalRevenue)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Payment Collected
            </p>
            <p className="text-lg font-extrabold text-emerald-600">
              {fmtNpr(totalPaid)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Payment Remaining
            </p>
            <p className="text-lg font-extrabold text-rose-600">
              {fmtNpr(totalRemaining)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Filtered
            </p>
            <p className="text-lg font-extrabold">{filtered.length}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
            <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
              Page
            </p>
            <p className="text-lg font-extrabold">
              {page} / {totalPages}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10">
                <th className="px-3 py-2 font-semibold">Vehicle</th>
                <th className="px-3 py-2 font-semibold">Customer</th>
                <th className="px-3 py-2 font-semibold">Dates</th>
                <th className="px-3 py-2 font-semibold">Total</th>
                <th className="px-3 py-2 font-semibold">Paid</th>
                <th className="px-3 py-2 font-semibold">Remaining</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold">Payment</th>
                <th className="px-3 py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((b) => (
                <tr
                  key={b.id}
                  className="border-b border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  <td className="px-3 py-2">
                    <p className="font-semibold">
                      {b.vehicles?.name || "Vehicle"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.vehicles?.category} • {b.vehicles?.vehicle_number}
                    </p>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold">{b.customer_name}</p>
                    <p className="text-xs text-slate-500">{b.customer_phone}</p>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-semibold">
                      {fmtDate(b.start_date)} → {fmtDate(b.end_date)}
                    </p>
                    <p className="text-xs text-slate-500">{b.pickup_time}</p>
                  </td>
                  <td className="px-3 py-2 font-semibold">
                    {fmtNpr(b.total_amount)}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-semibold text-emerald-700">
                      {fmtNpr(b.paid_amount || 0)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`font-semibold ${Number(b.remaining_amount || b.total_amount - (b.paid_amount || 0)) > 0 ? "text-rose-600" : "text-emerald-600"}`}
                    >
                      {fmtNpr(
                        b.remaining_amount ||
                          Number(b.total_amount || 0) -
                            Number(b.paid_amount || 0),
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={b.status}
                      onChange={(e) => updateStatus(b.id, e.target.value)}
                      className={statusSelectCls(b.status) + " w-[110px]"}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                      {b.status === "cancelled" && (
                        <option value="cancelled">Cancelled</option>
                      )}
                    </select>
                    {b.status === "cancelled" && (
                      <p className="mt-1 max-w-[180px] text-[10px] text-rose-600">
                        {cancellationRemark(b)}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={b.payment_status || "pending"}
                      onChange={async (e) => {
                        const newPaymentStatus = e.target.value;
                        const isPaid = newPaymentStatus === "completed";
                        const paidAmount = isPaid
                          ? b.total_amount
                          : newPaymentStatus === "partial"
                            ? b.paid_amount || 0
                            : 0;

                        // Update booking
                        await supabase
                          .from("bookings")
                          .update({
                            payment_status: newPaymentStatus,
                            is_paid: isPaid,
                            paid_amount: paidAmount,
                            remaining_amount: isPaid
                              ? 0
                              : b.total_amount - paidAmount,
                          })
                          .eq("id", b.id);

                        // Also update payment record if exists
                        await supabase
                          .from("payments")
                          .update({
                            status: newPaymentStatus,
                          })
                          .eq("booking_id", b.id);

                        await fetch_();
                      }}
                      className={`w-[100px] rounded-lg border px-2 py-1 text-xs font-semibold outline-none ${
                        b.payment_status === "completed"
                          ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                          : b.payment_status === "partial"
                            ? "border-amber-200 bg-amber-100 text-amber-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      <option value="pending">Pending</option>
                      <option value="partial">Partial</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <button
                        onClick={() => openDetail(b)}
                        className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600"
                      >
                        View
                      </button>
                      <button
                        onClick={() => openEditModal(b)}
                        className="rounded-lg bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-200"
                      >
                        Edit
                      </button>
                      {b.status !== "cancelled" && (
                        <button
                          onClick={() => openCancellation(b)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(b.id)}
                        className="rounded-lg bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#1a2228]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-extrabold">Create Manual Booking</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleCreateBooking} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Vehicle *</span>
                  {vehiclesLoading ? (
                    <div className={inp + " flex items-center gap-2"}>
                      <span className="animate-spin w-4 h-4 border-2 border-[#1f7668] border-t-transparent rounded-full"></span>
                      Loading vehicles...
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        placeholder="Search vehicles..."
                        value={vehicleSearch}
                        onChange={(e) => setVehicleSearch(e.target.value)}
                        className={inp + " mb-2"}
                      />
                      <select
                        id="createfield-vehicle_id"
                        value={createForm.vehicle_id}
                        onChange={(e) => {
                          setCreateForm({
                            ...createForm,
                            vehicle_id: e.target.value,
                          });
                          const selected = vehicles.find(
                            (v: any) => v.id === e.target.value,
                          );
                          if (selected) setVehicleSearch(selected.name);
                        }}
                        required
                        className={inp}
                        size={Math.min(5, filteredVehicles.length + 1)}
                      >
                        <option value="">Select Vehicle</option>
                        {filteredVehicles.map((v: any) => {
                          const price =
                            v.price_per_day || v.pricePerDay || v.price || 0;
                          return (
                            <option key={v.id} value={v.id}>
                              {v.name} {v.brand ? `(${v.brand}` : ""}{" "}
                              {v.model ? `${v.model})` : v.brand ? ")" : ""}{" "}
                              {v.vehicle_number ? `- ${v.vehicle_number}` : ""}{" "}
                              - NPR {price.toLocaleString()}/day
                            </option>
                          );
                        })}
                      </select>
                      {filteredVehicles.length === 0 && vehicleSearch && (
                        <p className="text-xs text-amber-600 mt-1">
                          No vehicles found matching "{vehicleSearch}"
                        </p>
                      )}
                    </>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Customer Name *</span>
                  <input
                    id="createfield-customer_name"
                    type="text"
                    value={createForm.customer_name}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (/^[a-zA-Z\s'-]*$/.test(val) || val === "") {
                        setCreateForm({ ...createForm, customer_name: val });
                        if (createErrors.customer_name)
                          setCreateErrors({
                            ...createErrors,
                            customer_name: "",
                          });
                      }
                    }}
                    required
                    className={`${inp} ${createErrors.customer_name ? "border-rose-400" : ""}`}
                  />
                  {createErrors.customer_name && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.customer_name}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Customer Phone *
                  </span>
                  <input
                    id="createfield-customer_phone"
                    type="tel"
                    value={createForm.customer_phone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^\d]/g, "");
                      if (val.length <= 10) {
                        setCreateForm({ ...createForm, customer_phone: val });
                        if (createErrors.customer_phone)
                          setCreateErrors({
                            ...createErrors,
                            customer_phone: "",
                          });
                      }
                    }}
                    required
                    placeholder="98XXXXXXXX"
                    maxLength={10}
                    className={`${inp} ${createErrors.customer_phone ? "border-rose-400" : ""}`}
                  />
                  {createErrors.customer_phone && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.customer_phone}
                    </span>
                  )}
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Customer Email</span>
                  <input
                    id="createfield-customer_email"
                    type="email"
                    value={createForm.customer_email}
                    onChange={(e) => {
                      setCreateForm({
                        ...createForm,
                        customer_email: e.target.value,
                      });
                      if (createErrors.customer_email)
                        setCreateErrors({
                          ...createErrors,
                          customer_email: "",
                        });
                    }}
                    className={`${inp} ${createErrors.customer_email ? "border-rose-400" : ""}`}
                  />
                  {createErrors.customer_email && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.customer_email}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Start Date *</span>
                  <input
                    id="createfield-start_date"
                    type="date"
                    min={new Date().toISOString().split("T")[0]}
                    value={createForm.start_date}
                    onChange={(e) => {
                      setCreateForm({
                        ...createForm,
                        start_date: e.target.value,
                      });
                      if (createErrors.start_date)
                        setCreateErrors({ ...createErrors, start_date: "" });
                    }}
                    required
                    className={`${inp} ${createErrors.start_date ? "border-rose-400" : ""}`}
                  />
                  {createErrors.start_date && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.start_date}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">End Date *</span>
                  <input
                    id="createfield-end_date"
                    type="date"
                    min={
                      createForm.start_date ||
                      new Date().toISOString().split("T")[0]
                    }
                    value={createForm.end_date}
                    onChange={(e) => {
                      setCreateForm({
                        ...createForm,
                        end_date: e.target.value,
                      });
                      if (createErrors.end_date)
                        setCreateErrors({ ...createErrors, end_date: "" });
                    }}
                    required
                    className={`${inp} ${createErrors.end_date ? "border-rose-400" : ""}`}
                  />
                  {createErrors.end_date && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.end_date}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Pickup Time</span>
                  <input
                    type="time"
                    value={createForm.pickup_time}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        pickup_time: e.target.value,
                      })
                    }
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Driver Option</span>
                  <select
                    value={createForm.driver_option}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        driver_option: e.target.value,
                      })
                    }
                    className={inp}
                  >
                    <option value="self_drive">Self Drive</option>
                    <option value="with_driver">With Driver</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Pickup Location *
                  </span>
                  <input
                    id="createfield-pickup_location"
                    type="text"
                    value={createForm.pickup_location}
                    onChange={(e) => {
                      setCreateForm({
                        ...createForm,
                        pickup_location: e.target.value,
                      });
                      if (createErrors.pickup_location)
                        setCreateErrors({
                          ...createErrors,
                          pickup_location: "",
                        });
                    }}
                    required
                    placeholder="e.g. Banasthali, Kathmandu"
                    className={`${inp} ${createErrors.pickup_location ? "border-rose-400" : ""}`}
                  />
                  {createErrors.pickup_location && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.pickup_location}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Dropoff Location
                  </span>
                  <input
                    id="createfield-dropoff_location"
                    type="text"
                    value={createForm.dropoff_location}
                    onChange={(e) => {
                      setCreateForm({
                        ...createForm,
                        dropoff_location: e.target.value,
                      });
                      if (createErrors.dropoff_location)
                        setCreateErrors({
                          ...createErrors,
                          dropoff_location: "",
                        });
                    }}
                    placeholder="e.g. Airport, Kathmandu (optional)"
                    className={`${inp} ${createErrors.dropoff_location ? "border-rose-400" : ""}`}
                  />
                  {createErrors.dropoff_location && (
                    <span className="text-[11px] text-rose-600">
                      {createErrors.dropoff_location}
                    </span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Payment Method</span>
                  <select
                    value={createForm.payment_method}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        payment_method: e.target.value,
                      })
                    }
                    className={inp}
                  >
                    <option value="cash">Cash</option>
                    <option value="online">Online Transfer</option>
                    <option value="card">Card</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Paid Amount (NPR)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={createForm.paid_amount}
                    onChange={(e) => {
                      const val =
                        e.target.value === "" ? "" : Number(e.target.value);
                      setCreateForm({ ...createForm, paid_amount: val as any });
                    }}
                    className={inp}
                    placeholder="0"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Status</span>
                  <select
                    value={createForm.status}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, status: e.target.value })
                    }
                    className={inp}
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="active">Active</option>
                  </select>
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Notes</span>
                  <textarea
                    rows={2}
                    value={createForm.notes}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, notes: e.target.value })
                    }
                    className={inp}
                  ></textarea>
                </label>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#1f7668] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50"
                >
                  {saving ? "Creating…" : "Create Booking"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-6 py-2 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {billModalState.show && (
        <div className="fixed inset-0 z-[9999] overflow-auto bg-gray-100">
          <div className="min-h-screen">
            <div className="sticky top-0 z-50 bg-white border-b px-4 py-2 flex justify-between items-center">
              <h2 className="text-lg font-bold">Invoice Preview</h2>
              <button
                onClick={closeBillModal}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded"
              >
                Close
              </button>
            </div>
            {/* <Invoice booking={billModalState.booking} /> */}
            <div className="p-8 text-center">
              Invoice component needs to be converted
            </div>
          </div>
        </div>
      )}

      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#1a2228]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-extrabold">Edit Booking</h3>
              <button
                onClick={() => setShowEdit(false)}
                className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleEditBooking} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Customer Name *</span>
                  <input
                    type="text"
                    value={editForm.customer_name || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        customer_name: e.target.value,
                      })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Customer Email</span>
                  <input
                    type="email"
                    value={editForm.customer_email || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        customer_email: e.target.value,
                      })
                    }
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Customer Phone *
                  </span>
                  <input
                    type="tel"
                    value={editForm.customer_phone || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        customer_phone: e.target.value,
                      })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Start Date *</span>
                  <input
                    type="date"
                    value={editForm.start_date || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, start_date: e.target.value })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">End Date *</span>
                  <input
                    type="date"
                    value={editForm.end_date || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, end_date: e.target.value })
                    }
                    required
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Pickup Time</span>
                  <input
                    type="time"
                    value={editForm.pickup_time || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, pickup_time: e.target.value })
                    }
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Driver Option</span>
                  <select
                    value={editForm.driver_option || "self_drive"}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        driver_option: e.target.value,
                      })
                    }
                    className={inp}
                  >
                    <option value="self_drive">Self Drive</option>
                    <option value="with_driver">With Driver</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Pickup Location</span>
                  <input
                    type="text"
                    value={editForm.pickup_location || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        pickup_location: e.target.value,
                      })
                    }
                    placeholder="Enter pickup location"
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">
                    Dropoff Location
                  </span>
                  <input
                    type="text"
                    value={editForm.dropoff_location || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        dropoff_location: e.target.value,
                      })
                    }
                    placeholder="Enter dropoff location"
                    className={inp}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Status</span>
                  <select
                    value={editForm.status || "pending"}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value })
                    }
                    className={inp}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Notes</span>
                  <textarea
                    rows={2}
                    value={editForm.notes || ""}
                    onChange={(e) =>
                      setEditForm({ ...editForm, notes: e.target.value })
                    }
                    className={inp}
                  ></textarea>
                </label>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-6 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="rounded-xl border border-slate-200 px-6 py-2 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancellationModal}

      {showInspection && inspectionBooking && (
        <div className="fixed inset-0 z-[9999] overflow-auto bg-slate-100 dark:bg-slate-900">
          <div className="sticky top-0 z-50 bg-white dark:bg-[#1a2228] border-b dark:border-white/10 px-4 py-3 flex items-center justify-between shadow-sm">
            <div>
              <h2 className="text-lg font-bold dark:text-white">
                Vehicle Inspection
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {inspectionBooking.vehicles?.name || "Vehicle"} —{" "}
                {inspectionBooking.customer_name}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex rounded-lg border border-slate-200 dark:border-white/10 overflow-hidden">
                <button
                  onClick={() => setInspectionType("before_trip")}
                  className={`px-4 py-2 text-sm font-semibold transition ${inspectionType === "before_trip" ? "bg-blue-500 text-white" : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-50"}`}
                >
                  Before Trip
                </button>
                <button
                  onClick={() => setInspectionType("after_trip")}
                  className={`px-4 py-2 text-sm font-semibold transition ${inspectionType === "after_trip" ? "bg-amber-500 text-white" : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-50"}`}
                >
                  After Trip
                </button>
              </div>
              <button
                onClick={() => {
                  setShowInspection(false);
                  setInspectionBooking(null);
                }}
                className="px-3 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 rounded-lg font-semibold text-sm dark:text-white"
              >
                ✕ Close
              </button>
            </div>
          </div>
          <div className="min-h-screen p-4 sm:p-6">
            {/* Render both inspections but only show the active one - this preserves state */}
            <div
              className={inspectionType === "before_trip" ? "block" : "hidden"}
            >
              <VehicleInspection
                key={`list-before-${inspectionBooking.id}`}
                booking={inspectionBooking}
                inspectionType="before_trip"
                onComplete={async () => {
                  setShowInspection(false);
                  setInspectionBooking(null);
                  const fresh = await fetch_();
                  if (detail?.id === inspectionBooking.id) {
                    setDetail(
                      fresh.find((b: any) => b.id === inspectionBooking.id) ||
                        null,
                    );
                  }
                }}
                onCancel={() => {
                  setShowInspection(false);
                  setInspectionBooking(null);
                }}
              />
            </div>
            <div
              className={inspectionType === "after_trip" ? "block" : "hidden"}
            >
              <VehicleInspection
                key={`list-after-${inspectionBooking.id}`}
                booking={inspectionBooking}
                inspectionType="after_trip"
                onComplete={async () => {
                  setShowInspection(false);
                  setInspectionBooking(null);
                  const fresh = await fetch_();
                  if (detail?.id === inspectionBooking.id) {
                    setDetail(
                      fresh.find((b: any) => b.id === inspectionBooking.id) ||
                        null,
                    );
                  }
                }}
                onCancel={() => {
                  setShowInspection(false);
                  setInspectionBooking(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
