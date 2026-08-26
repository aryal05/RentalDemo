"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/Toast";
import {
  validateNepalPhone,
  validateEmail,
  validateName,
} from "@/lib/validations";
import { useSearchParams } from "next/navigation";

const panel =
  "rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none";
const heading = "text-[20px] font-extrabold tracking-[-0.02em]";
const STATUS_OPTIONS = ["pending", "approved", "rejected"];
const fmtNpr = (v: number) => `NPR ${Number(v || 0).toLocaleString()}`;
const fmtDate = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
const fmtDateTime = (d: string) =>
  d
    ? new Date(d).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const inp =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f7668] dark:border-white/10 dark:bg-white/5 dark:text-slate-100";
const EMPTY_CREATE_FORM = {
  full_name: "",
  business_name: "",
  email: "",
  phone: "",
  city: "",
  fleet_count: "1",
  service_type: "self_drive",
  price_min: "",
  price_max: "",
  description: "",
  terms_accepted: true,
  status: "pending",
};

const statusCls = (s: string) => {
  const base = "rounded-full px-2.5 py-1 text-xs font-semibold";
  if (s === "approved")
    return `${base} bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300`;
  if (s === "pending")
    return `${base} bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300`;
  if (s === "rejected")
    return `${base} bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300`;
  return `${base} bg-slate-100 text-slate-600`;
};

const serviceLabel = (s: string) => {
  if (s === "self_drive") return "Self-Drive";
  if (s === "with_driver") return "With Driver";
  if (s === "both") return "Both";
  return s;
};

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

export default function AdminVendorEnquiries() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<any>(null);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [imageModal, setImageModal] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createData, setCreateData] = useState(EMPTY_CREATE_FORM);
  const [createImages, setCreateImages] = useState<File[]>([]);
  const [createPreviews, setCreatePreviews] = useState<string[]>([]);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const createImageRef = useRef<HTMLInputElement>(null);
  const [vendorRecord, setVendorRecord] = useState<any>(null);
  const [vendorVehicles, setVendorVehicles] = useState<any[]>([]);
  const [vendorBookings, setVendorBookings] = useState<any[]>([]);
  const [vendorDetailLoading, setVendorDetailLoading] = useState(false);
  const perPage = 10;

  const fetch_ = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("vendor_enquiries")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) console.error("Fetch error:", error);
    setEnquiries(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetch_();
  }, []);

  const filtered = useMemo(() => {
    return enquiries.filter((e: any) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        [e.full_name, e.business_name, e.email, e.phone, e.city].some((f) =>
          String(f || "")
            .toLowerCase()
            .includes(q),
        );
      const matchStatus = !statusFilter || e.status === statusFilter;
      return matchQ && matchStatus;
    });
  }, [enquiries, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);
  const pendingCount = enquiries.filter((e) => e.status === "pending").length;
  const approvedCount = enquiries.filter((e) => e.status === "approved").length;
  const rejectedCount = enquiries.filter((e) => e.status === "rejected").length;

  const clearFilters = () => {
    setStatusFilter("");
    setSearch("");
    setPage(1);
  };

  const ensureVendorRecord = async (entry: any) => {
    const normalizedEmail = String(entry.email || "")
      .trim()
      .toLowerCase();
    let query = supabase.from("vendors").select("id").limit(1);
    query = normalizedEmail
      ? query.eq("email", normalizedEmail)
      : query.eq("name", entry.business_name);
    const { data: existing, error: lookupError } = await query.maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) {
      await supabase
        .from("vendors")
        .update({
          status: "active",
          contact_person: entry.full_name || null,
          phone: entry.phone || null,
          address: entry.city || null,
        })
        .eq("id", existing.id);
      return existing.id;
    }
    const { data: created, error } = await supabase
      .from("vendors")
      .insert({
        name: entry.business_name,
        contact_person: entry.full_name,
        email: normalizedEmail || null,
        phone: entry.phone || null,
        address: entry.city || null,
        status: "active",
      })
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  };

  const openVendorDetail = async (entry: any) => {
    setDetail(entry);
    setVendorDetailLoading(true);
    setVendorRecord(null);
    setVendorVehicles([]);
    setVendorBookings([]);
    try {
      let vendor: any = null;
      if (entry.vendor_id) {
        const { data } = await supabase
          .from("vendors")
          .select("*")
          .eq("id", entry.vendor_id)
          .maybeSingle();
        vendor = data;
      }
      if (!vendor && entry.status === "approved") {
        const vendorId = await ensureVendorRecord(entry);
        await supabase
          .from("vendor_enquiries")
          .update({ vendor_id: vendorId })
          .eq("id", entry.id);
        const { data } = await supabase
          .from("vendors")
          .select("*")
          .eq("id", vendorId)
          .maybeSingle();
        vendor = data;
        entry = { ...entry, vendor_id: vendorId };
        setDetail(entry);
      }
      setVendorRecord(vendor);
      if (vendor?.id) {
        const { data: cars } = await supabase
          .from("vehicles")
          .select("*")
          .eq("vendor_id", vendor.id)
          .order("created_at", { ascending: false });
        setVendorVehicles(cars || []);
        const vehicleIds = (cars || []).map((car: any) => car.id);
        if (vehicleIds.length > 0) {
          const { data: bookingRows } = await supabase
            .from("bookings")
            .select(
              "id,booking_code,vehicle_id,customer_name,customer_email,customer_phone,start_date,end_date,status,total_amount,paid_amount,created_at,vehicles(name,brand,vehicle_number)",
            )
            .in("vehicle_id", vehicleIds)
            .order("created_at", { ascending: false });
          const bookingIds = (bookingRows || []).map(
            (booking: any) => booking.id,
          );
          const { data: paymentRows } =
            bookingIds.length > 0
              ? await supabase
                  .from("payments")
                  .select("booking_id,amount")
                  .in("booking_id", bookingIds)
                  .eq("status", "completed")
              : { data: [] as any[] };
          const paidByBooking = (paymentRows || []).reduce(
            (map: Record<string, number>, payment: any) => {
              map[payment.booking_id] =
                (map[payment.booking_id] || 0) + Number(payment.amount || 0);
              return map;
            },
            {},
          );
          setVendorBookings(
            (bookingRows || []).map((booking: any) => {
              const total = Number(booking.total_amount || 0);
              const collected = Math.min(
                Math.max(
                  Number(booking.paid_amount || 0),
                  paidByBooking[booking.id] || 0,
                ),
                total,
              );
              return {
                ...booking,
                collected_amount: collected,
                remaining_amount: Math.max(0, total - collected),
              };
            }),
          );
        }
      }
    } catch (error: any) {
      toast.error("Could not load vendor fleet: " + error.message);
    } finally {
      setVendorDetailLoading(false);
    }
  };

  useEffect(() => {
    const detailId = searchParams?.get("detail");
    if (!detailId || enquiries.length === 0 || detail?.id === detailId) return;
    const found = enquiries.find((item) => item.id === detailId);
    if (found) openVendorDetail(found);
  }, [searchParams, enquiries]);

  useEffect(() => {
    if (!detail?.id || detail.status !== "approved") return;
    const refresh = () => openVendorDetail(detail);
    const channel = supabase
      .channel(`vendor-finance-${detail.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "vehicle_bookings" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, refresh)
      .subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      supabase.removeChannel(channel);
    };
  }, [detail?.id, detail?.status]);

  const handleCreateImages = (files: File[]) => {
    const valid = files.filter(
      (file) =>
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        file.size <= 5 * 1024 * 1024,
    );
    if (valid.length !== files.length)
      toast.warning("Only JPG, PNG, or WebP images up to 5 MB are allowed.");
    const next = [...createImages, ...valid].slice(0, 5);
    createPreviews.forEach((url) => URL.revokeObjectURL(url));
    setCreateImages(next);
    setCreatePreviews(next.map((file) => URL.createObjectURL(file)));
  };

  const removeCreateImage = (index: number) => {
    createPreviews.forEach((url) => URL.revokeObjectURL(url));
    const next = createImages.filter((_, itemIndex) => itemIndex !== index);
    setCreateImages(next);
    setCreatePreviews(next.map((file) => URL.createObjectURL(file)));
  };

  const closeCreate = () => {
    createPreviews.forEach((url) => URL.revokeObjectURL(url));
    setShowCreate(false);
    setCreateData(EMPTY_CREATE_FORM);
    setCreateImages([]);
    setCreatePreviews([]);
    setCreateErrors({});
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const nameCheck = validateName(createData.full_name);
    if (!nameCheck.valid) errors.full_name = nameCheck.message;
    if (!createData.business_name.trim())
      errors.business_name = "Business name is required.";
    const emailCheck = validateEmail(createData.email);
    if (!emailCheck.valid) errors.email = emailCheck.message;
    const phoneCheck = validateNepalPhone(createData.phone);
    if (!phoneCheck.valid) errors.phone = phoneCheck.message;
    if (!createData.city.trim()) errors.city = "City or location is required.";
    if (Number(createData.fleet_count) < 1)
      errors.fleet_count = "Fleet size must be at least 1.";
    if (Number(createData.price_min) < 0 || createData.price_min === "")
      errors.price_min = "Enter the minimum daily price.";
    if (
      Number(createData.price_max) < Number(createData.price_min) ||
      createData.price_max === ""
    )
      errors.price_max = "Maximum price must be at least the minimum price.";
    if (!createData.terms_accepted)
      errors.terms_accepted =
        "Confirm that the vendor accepted the partnership terms.";
    setCreateErrors(errors);
    if (Object.keys(errors).length)
      return toast.error(Object.values(errors)[0]);

    setSaving(true);
    try {
      const imageUrls: string[] = [];
      for (const file of createImages) {
        const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const path = `admin-enquiries/${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("vendor-images")
          .upload(path, file, { cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage
          .from("vendor-images")
          .getPublicUrl(path);
        imageUrls.push(data.publicUrl);
      }
      const payload = {
        full_name: createData.full_name.trim(),
        business_name: createData.business_name.trim(),
        email: createData.email.trim().toLowerCase(),
        phone: createData.phone.trim(),
        city: createData.city.trim(),
        fleet_count: Number(createData.fleet_count),
        service_type: createData.service_type,
        price_min: Number(createData.price_min),
        price_max: Number(createData.price_max),
        description: createData.description.trim() || null,
        car_images: imageUrls,
        terms_accepted: createData.terms_accepted,
        status: createData.status,
        reviewed_at:
          createData.status === "approved" ? new Date().toISOString() : null,
      };
      const { data: enquiry, error } = await supabase
        .from("vendor_enquiries")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      if (createData.status === "approved") {
        const vendorId = await ensureVendorRecord(enquiry);
        await supabase
          .from("vendor_enquiries")
          .update({ vendor_id: vendorId })
          .eq("id", enquiry.id);
      }
      closeCreate();
      await fetch_();
      toast.success(
        createData.status === "approved"
          ? "Vendor added and approved."
          : "Vendor enquiry added manually.",
      );
    } catch (err: any) {
      toast.error("Failed to add vendor: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (id: string) => {
    if (!confirm("Approve this vendor enquiry?")) return;
    setSaving(true);
    try {
      const enquiry = enquiries.find((item) => item.id === id) || detail;
      const { error } = await supabase
        .from("vendor_enquiries")
        .update({
          status: "approved",
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      if (enquiry) {
        const vendorId = await ensureVendorRecord(enquiry);
        await supabase
          .from("vendor_enquiries")
          .update({ vendor_id: vendorId })
          .eq("id", id);
      }
      await fetch_();
      if (detail?.id === id) {
        const updated = enquiries.find((e) => e.id === id);
        if (updated) setDetail({ ...updated, status: "approved" });
      }
      toast.success("Vendor enquiry approved!");
    } catch (err: any) {
      toast.error("Failed to approve: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async (id: string) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("vendor_enquiries")
        .update({
          status: "rejected",
          rejection_reason: rejectReason || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      const rejectedEntry = enquiries.find((item) => item.id === id) || detail;
      if (rejectedEntry?.vendor_id)
        await supabase
          .from("vendors")
          .update({ status: "inactive" })
          .eq("id", rejectedEntry.vendor_id);
      setShowReject(false);
      setRejectReason("");
      await fetch_();
      if (detail?.id === id) {
        const updated = enquiries.find((e) => e.id === id);
        if (updated)
          setDetail({
            ...updated,
            status: "rejected",
            rejection_reason: rejectReason,
          });
      }
      toast.success("Vendor enquiry rejected.");
    } catch (err: any) {
      toast.error("Failed to reject: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetPending = async (entry: any) => {
    const { error } = await supabase
      .from("vendor_enquiries")
      .update({ status: "pending", reviewed_at: null, rejection_reason: null })
      .eq("id", entry.id);
    if (error) return toast.error(error.message);
    if (entry.vendor_id)
      await supabase
        .from("vendors")
        .update({ status: "inactive" })
        .eq("id", entry.vendor_id);
    await fetch_();
    setDetail((prev: any) => ({
      ...prev,
      status: "pending",
      rejection_reason: null,
    }));
    toast.success("Status reset to pending");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this enquiry permanently?")) return;
    try {
      const { error } = await supabase
        .from("vendor_enquiries")
        .delete()
        .eq("id", id);
      if (error) throw error;
      if (detail?.id === id) setDetail(null);
      await fetch_();
      toast.success("Vendor enquiry deleted!");
    } catch (err: any) {
      console.error("Delete error:", err);
      toast.error("Failed to delete: " + (err.message || "Unknown error"));
    }
  };

  const handleEdit = (e: any) => {
    setEditData({
      id: e.id,
      full_name: e.full_name || "",
      business_name: e.business_name || "",
      email: e.email || "",
      phone: e.phone || "",
      city: e.city || "",
      fleet_count: e.fleet_count || 1,
      service_type: e.service_type || "self_drive",
      price_min: e.price_min || 0,
      price_max: e.price_max || 0,
      description: e.description || "",
      status: e.status || "pending",
      vendor_id: e.vendor_id || null,
    });
    setEditMode(true);
  };

  const handleSaveEdit = async () => {
    if (!editData) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("vendor_enquiries")
        .update({
          full_name: editData.full_name,
          business_name: editData.business_name,
          email: editData.email,
          phone: editData.phone,
          city: editData.city,
          fleet_count: editData.fleet_count,
          service_type: editData.service_type,
          price_min: editData.price_min,
          price_max: editData.price_max,
          description: editData.description,
          status: editData.status,
          reviewed_at:
            editData.status !== detail?.status
              ? new Date().toISOString()
              : undefined,
        })
        .eq("id", editData.id);
      if (error) throw error;
      if (editData.status === "approved") {
        const vendorId = await ensureVendorRecord(editData);
        await supabase
          .from("vendor_enquiries")
          .update({ vendor_id: vendorId })
          .eq("id", editData.id);
      } else if (editData.vendor_id) {
        await supabase
          .from("vendors")
          .update({ status: "inactive" })
          .eq("id", editData.vendor_id);
      }
      setEditMode(false);
      setEditData(null);
      await fetch_();
      if (detail?.id === editData.id) {
        setDetail((prev: any) => ({ ...prev, ...editData }));
      }
      toast.success("Vendor enquiry updated!");
    } catch (err: any) {
      toast.error("Failed to update: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-10 w-10 border-[3px] border-[#2c766e] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  /* Detail View */
  if (detail) {
    const e = detail;
    return (
      <div className="space-y-4">
        <div className={`${panel} p-4 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                setDetail(null);
                window.history.replaceState({}, "", "/admin/vendor-enquiries");
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <span className="material-symbols-outlined text-[16px]">
                west
              </span>{" "}
              Back to List
            </button>
            <span className={statusCls(e.status)}>
              {e.status.charAt(0).toUpperCase() + e.status.slice(1)}
            </span>
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                  Vendor Enquiry
                </p>
                <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-slate-900 dark:text-slate-100">
                  {e.business_name}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {e.full_name} • {e.city}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Submitted
                </p>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {fmtDateTime(e.created_at)}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <Field label="Full Name" value={e.full_name} />
              <Field label="Business Name" value={e.business_name} />
              <Field label="Email" value={e.email} />
              <Field label="Phone" value={e.phone} />
              <Field label="City / Location" value={e.city} />
              <Field label="Fleet Size" value={`${e.fleet_count} cars`} />
              <Field
                label="Service Type"
                value={serviceLabel(e.service_type)}
              />
              <Field
                label="Price Range"
                value={`${fmtNpr(e.price_min)} - ${fmtNpr(e.price_max)}`}
              />
              <Field
                label="Terms Accepted"
                value={e.terms_accepted ? "Yes" : "No"}
              />
            </div>

            {e.description && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-white/70 p-4 dark:border-white/10 dark:bg-slate-900/40">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 mb-2">
                  Description
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {e.description}
                </p>
              </div>
            )}

            {/* Car Images */}
            {e.car_images && e.car_images.length > 0 && (
              <div className="mt-6">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">
                  Car Images ({e.car_images.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {e.car_images.map((img: string, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setImageModal(img)}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 hover:border-[#1f7668] transition"
                    >
                      <img
                        src={img}
                        alt={`Car ${idx + 1}`}
                        className="w-full h-24 object-cover transition group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-center justify-center">
                        <span className="material-symbols-outlined text-white opacity-0 group-hover:opacity-100 transition">
                          zoom_in
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {e.status === "approved" && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Active Vendor Directory
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {vendorRecord?.name || e.business_name}
                      {vendorRecord?.phone ? ` · ${vendorRecord.phone}` : ""}
                    </p>
                  </div>
                  {vendorRecord?.id && (
                    <a
                      href={`/admin/vehicles?vendor=${vendorRecord.id}&sourceEnquiry=${e.id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        add_circle
                      </span>
                      Add Car for Vendor
                    </a>
                  )}
                </div>

                <section className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-extrabold">
                        Registered Vendor Cars
                      </h4>
                      <p className="text-xs text-slate-500">
                        Rentable vehicles linked to this vendor
                      </p>
                    </div>
                    <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700">
                      {vendorVehicles.length} cars
                    </span>
                  </div>
                  {vendorDetailLoading ? (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Loading vendor fleet...
                    </p>
                  ) : vendorVehicles.length === 0 ? (
                    <p className="rounded-lg border-2 border-dashed border-slate-200 py-6 text-center text-xs text-slate-400 dark:border-white/10">
                      No individual cars registered yet. Use “Add Car for
                      Vendor” to enter the vehicle name, plate, rate, documents,
                      and images.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {vendorVehicles.map((car) => (
                        <a
                          key={car.id}
                          href={`/admin/vehicles?detail=${car.id}`}
                          className="flex gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-[#1f7668] hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
                        >
                          {car.primary_image_url || car.image_url ? (
                            <img
                              src={car.primary_image_url || car.image_url}
                              alt={car.name}
                              className="h-16 w-20 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-20 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/10">
                              <span className="material-symbols-outlined text-slate-400">
                                directions_car
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="font-bold">
                              {car.brand} {car.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {car.vehicle_number || "Plate not set"} ·{" "}
                              {car.category || "Uncategorized"}
                            </p>
                            <p className="mt-1 text-xs font-semibold text-[#1f7668]">
                              {fmtNpr(car.price_per_day)} / day · {car.status}
                            </p>
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold">
                        Booking History
                      </h4>
                      <p className="text-xs text-slate-500">
                        Customers and rental periods for this vendor’s cars
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-right">
                      <div><p className="text-[10px] uppercase text-slate-500">Billed</p><p className="text-sm font-bold">{fmtNpr(vendorBookings.reduce((sum, booking) => sum + Number(booking.total_amount || 0), 0))}</p></div>
                      <div><p className="text-[10px] uppercase text-slate-500">Collected</p><p className="text-sm font-bold text-emerald-600">{fmtNpr(vendorBookings.reduce((sum, booking) => sum + Number(booking.collected_amount || 0), 0))}</p></div>
                      <div><p className="text-[10px] uppercase text-slate-500">Due</p><p className="text-sm font-bold text-rose-600">{fmtNpr(vendorBookings.reduce((sum, booking) => sum + Number(booking.remaining_amount || 0), 0))}</p></div>
                    </div>
                  </div>
                  {vendorBookings.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No bookings recorded for this vendor’s cars.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-xs">
                        <thead>
                          <tr className="border-b text-left uppercase tracking-wider text-slate-500 dark:border-white/10">
                            <th className="px-2 py-2">Booking</th>
                            <th className="px-2 py-2">Car</th>
                            <th className="px-2 py-2">Customer</th>
                            <th className="px-2 py-2">Rental Period</th>
                            <th className="px-2 py-2">Billed</th>
                            <th className="px-2 py-2">Collected</th>
                            <th className="px-2 py-2">Due</th>
                            <th className="px-2 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vendorBookings.map((booking) => (
                            <tr
                              key={booking.id}
                              className="border-b dark:border-white/5"
                            >
                              <td className="px-2 py-3">
                                <a
                                  href={`/admin/bookings?detail=${booking.id}`}
                                  className="font-bold text-[#1f7668] hover:underline"
                                >
                                  {booking.booking_code ||
                                    booking.id.slice(0, 8)}
                                </a>
                              </td>
                              <td className="px-2 py-3 font-semibold">
                                {booking.vehicles?.brand}{" "}
                                {booking.vehicles?.name}
                                <p className="text-[10px] font-normal text-slate-500">
                                  {booking.vehicles?.vehicle_number}
                                </p>
                              </td>
                              <td className="px-2 py-3 font-semibold">
                                {booking.customer_name}
                                <p className="text-[10px] font-normal text-slate-500">
                                  {booking.customer_phone ||
                                    booking.customer_email}
                                </p>
                              </td>
                              <td className="whitespace-nowrap px-2 py-3">
                                {fmtDate(booking.start_date)} →{" "}
                                {fmtDate(booking.end_date)}
                              </td>
                              <td className="px-2 py-3 font-bold">
                                {fmtNpr(booking.total_amount)}
                              </td>
                              <td className="px-2 py-3 font-bold text-emerald-600">
                                {fmtNpr(booking.collected_amount)}
                              </td>
                              <td className={`px-2 py-3 font-bold ${Number(booking.remaining_amount || 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                                {fmtNpr(booking.remaining_amount)}
                              </td>
                              <td className="px-2 py-3 capitalize">
                                {booking.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {e.rejection_reason && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mb-1">
                  Rejection Reason
                </p>
                <p className="text-sm text-rose-700 dark:text-rose-300">
                  {e.rejection_reason}
                </p>
              </div>
            )}

            {/* Action Buttons - Show for all statuses */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => handleEdit(e)}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">
                  edit
                </span>
                Edit Details
              </button>
              {e.status === "pending" && (
                <>
                  <button
                    onClick={() => handleApprove(e.id)}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      check_circle
                    </span>
                    Approve Vendor
                  </button>
                  <button
                    onClick={() => setShowReject(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      cancel
                    </span>
                    Reject
                  </button>
                </>
              )}
              {e.status !== "pending" && (
                <button
                  onClick={() => handleResetPending(e)}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-500 px-5 py-2.5 text-sm font-semibold text-amber-600 transition hover:bg-amber-50 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    refresh
                  </span>
                  Reset to Pending
                </button>
              )}
              <button
                onClick={() => handleDelete(e.id)}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-300 px-5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">
                  delete
                </span>
                Delete
              </button>
            </div>

            {/* Reject Modal */}
            {showReject && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="w-full max-w-md rounded-2xl bg-white p-6 dark:bg-[#182226]">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
                    Reject Vendor Enquiry
                  </h3>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejection (optional)"
                    rows={4}
                    className={inp + " resize-none"}
                  />
                  <div className="mt-4 flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setShowReject(false);
                        setRejectReason("");
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleReject(e.id)}
                      disabled={saving}
                      className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Edit Modal */}
            {editMode && editData && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
                <div className="w-full max-w-2xl rounded-2xl bg-white p-6 dark:bg-[#182226] my-8">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
                    Edit Vendor Enquiry
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Full Name
                      </label>
                      <input
                        value={editData.full_name}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            full_name: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Business Name
                      </label>
                      <input
                        value={editData.business_name}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            business_name: e.target.value,
                          })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Email
                      </label>
                      <input
                        type="email"
                        value={editData.email}
                        onChange={(e) =>
                          setEditData({ ...editData, email: e.target.value })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Phone
                      </label>
                      <input
                        value={editData.phone}
                        onChange={(e) =>
                          setEditData({ ...editData, phone: e.target.value })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        City / Location
                      </label>
                      <input
                        value={editData.city}
                        onChange={(e) =>
                          setEditData({ ...editData, city: e.target.value })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Fleet Size
                      </label>
                      <input
                        type="number"
                        value={editData.fleet_count}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            fleet_count: parseInt(e.target.value) || 1,
                          })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Service Type
                      </label>
                      <select
                        value={editData.service_type}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            service_type: e.target.value,
                          })
                        }
                        className={inp}
                      >
                        <option value="self_drive">Self-Drive</option>
                        <option value="with_driver">With Driver</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Status
                      </label>
                      <select
                        value={editData.status}
                        onChange={(e) =>
                          setEditData({ ...editData, status: e.target.value })
                        }
                        className={inp}
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Price Min (NPR)
                      </label>
                      <input
                        type="number"
                        value={editData.price_min}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            price_min: parseInt(e.target.value) || 0,
                          })
                        }
                        className={inp}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Price Max (NPR)
                      </label>
                      <input
                        type="number"
                        value={editData.price_max}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            price_max: parseInt(e.target.value) || 0,
                          })
                        }
                        className={inp}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                        Description
                      </label>
                      <textarea
                        value={editData.description}
                        onChange={(e) =>
                          setEditData({
                            ...editData,
                            description: e.target.value,
                          })
                        }
                        rows={3}
                        className={inp + " resize-none"}
                      />
                    </div>
                  </div>
                  <div className="mt-6 flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setEditMode(false);
                        setEditData(null);
                      }}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveEdit}
                      disabled={saving}
                      className="rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white hover:bg-[#185f54] disabled:opacity-50"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Image Modal */}
        {imageModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setImageModal(null)}
          >
            <div className="relative max-w-4xl max-h-[90vh]">
              <img
                src={imageModal}
                alt="Car"
                className="max-w-full max-h-[85vh] object-contain rounded-xl"
              />
              <button
                onClick={() => setImageModal(null)}
                className="absolute -top-3 -right-3 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg hover:bg-slate-100"
              >
                <span className="material-symbols-outlined text-slate-700">
                  close
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* List View */
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className={`${panel} p-4 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className={heading}>Vendor Enquiries</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Manage vendor partnership applications
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54]"
            >
              <span className="material-symbols-outlined text-[18px]">
                person_add
              </span>{" "}
              Add Vendor
            </button>
            <div className="flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-1.5 dark:bg-amber-500/20">
              <span className="material-symbols-outlined text-amber-600 text-[18px]">
                pending
              </span>
              <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                {pendingCount} Pending
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-emerald-100 px-3 py-1.5 dark:bg-emerald-500/20">
              <span className="material-symbols-outlined text-emerald-600 text-[18px]">
                check_circle
              </span>
              <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                {approvedCount} Approved
              </span>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
              search
            </span>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, email, phone, city..."
              className={inp + " pl-10"}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inp + " w-[150px]"}
          >
            <option value="">All Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          {(search || statusFilter) && (
            <button
              onClick={clearFilters}
              className="text-sm font-semibold text-[#1f7668] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className={`${panel} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5">
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Vendor
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Contact
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  City
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Fleet
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Service
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Price Range
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Submitted
                </th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 dark:text-slate-200">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    No vendor enquiries found
                  </td>
                </tr>
              ) : (
                paged.map((e: any) => (
                  <tr
                    key={e.id}
                    className="border-b border-slate-100 hover:bg-slate-50/50 dark:border-white/5 dark:hover:bg-white/5 transition"
                  >
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {e.business_name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {e.full_name}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700 dark:text-slate-200">
                        {e.email}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {e.phone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {e.city}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {e.fleet_count} cars
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                      {serviceLabel(e.service_type)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {fmtNpr(e.price_min)} - {fmtNpr(e.price_max)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={statusCls(e.status)}>
                        {e.status.charAt(0).toUpperCase() + e.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs">
                      {fmtDate(e.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openVendorDetail(e)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                          title="View"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            visibility
                          </span>
                        </button>
                        <button
                          onClick={() => handleEdit(e)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                          title="Edit"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            edit
                          </span>
                        </button>
                        {e.status === "pending" && (
                          <>
                            <button
                              onClick={() => handleApprove(e.id)}
                              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                              title="Approve"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                check
                              </span>
                            </button>
                            <button
                              onClick={() => {
                                setDetail(e);
                                setShowReject(true);
                              }}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              title="Reject"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                close
                              </span>
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDelete(e.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/10"
                          title="Delete"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 dark:border-white/10">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Showing {(page - 1) * perPage + 1} to{" "}
              {Math.min(page * perPage, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
              >
                Prev
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-300">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-4">
          <div className="mx-auto my-6 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#182226]">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Add Vendor Manually
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Enter the same information collected by the public vendor
                  registration form.
                </p>
              </div>
              <button
                onClick={closeCreate}
                className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-semibold">Full Name *</span>
                  <input
                    value={createData.full_name}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        full_name: e.target.value,
                      })
                    }
                    className={inp}
                  />
                  {createErrors.full_name && (
                    <p className="text-xs text-rose-600">
                      {createErrors.full_name}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">Business Name *</span>
                  <input
                    value={createData.business_name}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        business_name: e.target.value,
                      })
                    }
                    className={inp}
                  />
                  {createErrors.business_name && (
                    <p className="text-xs text-rose-600">
                      {createErrors.business_name}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">Email *</span>
                  <input
                    type="email"
                    value={createData.email}
                    onChange={(e) =>
                      setCreateData({ ...createData, email: e.target.value })
                    }
                    className={inp}
                  />
                  {createErrors.email && (
                    <p className="text-xs text-rose-600">
                      {createErrors.email}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">Phone *</span>
                  <input
                    value={createData.phone}
                    maxLength={10}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        phone: e.target.value.replace(/[^0-9]/g, ""),
                      })
                    }
                    className={inp}
                    placeholder="98XXXXXXXX"
                  />
                  {createErrors.phone && (
                    <p className="text-xs text-rose-600">
                      {createErrors.phone}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">
                    City / Location *
                  </span>
                  <input
                    value={createData.city}
                    onChange={(e) =>
                      setCreateData({ ...createData, city: e.target.value })
                    }
                    className={inp}
                  />
                  {createErrors.city && (
                    <p className="text-xs text-rose-600">{createErrors.city}</p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">
                    Number of Cars *
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={createData.fleet_count}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        fleet_count: e.target.value,
                      })
                    }
                    className={inp}
                  />
                  {createErrors.fleet_count && (
                    <p className="text-xs text-rose-600">
                      {createErrors.fleet_count}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">Service Type *</span>
                  <select
                    value={createData.service_type}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        service_type: e.target.value,
                      })
                    }
                    className={inp}
                  >
                    <option value="self_drive">Self-Drive</option>
                    <option value="with_driver">With Driver</option>
                    <option value="both">Both</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">
                    Initial Status *
                  </span>
                  <select
                    value={createData.status}
                    onChange={(e) =>
                      setCreateData({ ...createData, status: e.target.value })
                    }
                    className={inp}
                  >
                    <option value="pending">Pending review</option>
                    <option value="approved">Approved vendor</option>
                  </select>
                  <p className="text-[10px] text-slate-500">
                    Approved entries are also added to the active vendor
                    directory.
                  </p>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">
                    Min Price / Day (NPR) *
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={createData.price_min}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        price_min: e.target.value,
                      })
                    }
                    className={inp}
                  />
                  {createErrors.price_min && (
                    <p className="text-xs text-rose-600">
                      {createErrors.price_min}
                    </p>
                  )}
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold">
                    Max Price / Day (NPR) *
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={createData.price_max}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        price_max: e.target.value,
                      })
                    }
                    className={inp}
                  />
                  {createErrors.price_max && (
                    <p className="text-xs text-rose-600">
                      {createErrors.price_max}
                    </p>
                  )}
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold">Description</span>
                  <textarea
                    rows={3}
                    value={createData.description}
                    onChange={(e) =>
                      setCreateData({
                        ...createData,
                        description: e.target.value,
                      })
                    }
                    className={inp + " resize-none"}
                    placeholder="Vendor business and fleet details"
                  />
                </label>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold">Car Images</p>
                    <p className="text-[10px] text-slate-500">
                      Optional, up to 5 JPG/PNG/WebP images, 5 MB each.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => createImageRef.current?.click()}
                    disabled={createImages.length >= 5}
                    className="rounded-lg border border-[#1f7668] px-3 py-1.5 text-xs font-semibold text-[#1f7668] disabled:opacity-40"
                  >
                    Choose Images
                  </button>
                </div>
                <input
                  ref={createImageRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleCreateImages(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
                {createPreviews.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {createPreviews.map((url, index) => (
                      <div key={url} className="relative">
                        <img
                          src={url}
                          alt={`Car ${index + 1}`}
                          className="h-20 w-full rounded-lg object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeCreateImage(index)}
                          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-xs text-white"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/5">
                <input
                  type="checkbox"
                  checked={createData.terms_accepted}
                  onChange={(e) =>
                    setCreateData({
                      ...createData,
                      terms_accepted: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <span>
                  I confirm that the vendor accepted the partnership terms and
                  conditions.
                </span>
              </label>
              {createErrors.terms_accepted && (
                <p className="text-xs text-rose-600">
                  {createErrors.terms_accepted}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeCreate}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#1f7668] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving
                    ? "Adding..."
                    : createData.status === "approved"
                      ? "Add & Approve Vendor"
                      : "Add Vendor Enquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal for List View */}
      {editMode && editData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 dark:bg-[#182226] my-8">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Edit Vendor Enquiry
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Full Name
                </label>
                <input
                  value={editData.full_name}
                  onChange={(e) =>
                    setEditData({ ...editData, full_name: e.target.value })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Business Name
                </label>
                <input
                  value={editData.business_name}
                  onChange={(e) =>
                    setEditData({ ...editData, business_name: e.target.value })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Email
                </label>
                <input
                  type="email"
                  value={editData.email}
                  onChange={(e) =>
                    setEditData({ ...editData, email: e.target.value })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Phone
                </label>
                <input
                  value={editData.phone}
                  onChange={(e) =>
                    setEditData({ ...editData, phone: e.target.value })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  City / Location
                </label>
                <input
                  value={editData.city}
                  onChange={(e) =>
                    setEditData({ ...editData, city: e.target.value })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Fleet Size
                </label>
                <input
                  type="number"
                  value={editData.fleet_count}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      fleet_count: parseInt(e.target.value) || 1,
                    })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Service Type
                </label>
                <select
                  value={editData.service_type}
                  onChange={(e) =>
                    setEditData({ ...editData, service_type: e.target.value })
                  }
                  className={inp}
                >
                  <option value="self_drive">Self-Drive</option>
                  <option value="with_driver">With Driver</option>
                  <option value="both">Both</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Status
                </label>
                <select
                  value={editData.status}
                  onChange={(e) =>
                    setEditData({ ...editData, status: e.target.value })
                  }
                  className={inp}
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Price Min (NPR)
                </label>
                <input
                  type="number"
                  value={editData.price_min}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      price_min: parseInt(e.target.value) || 0,
                    })
                  }
                  className={inp}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Price Max (NPR)
                </label>
                <input
                  type="number"
                  value={editData.price_max}
                  onChange={(e) =>
                    setEditData({
                      ...editData,
                      price_max: parseInt(e.target.value) || 0,
                    })
                  }
                  className={inp}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 block">
                  Description
                </label>
                <textarea
                  value={editData.description}
                  onChange={(e) =>
                    setEditData({ ...editData, description: e.target.value })
                  }
                  rows={3}
                  className={inp + " resize-none"}
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => {
                  setEditMode(false);
                  setEditData(null);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white hover:bg-[#185f54] disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
