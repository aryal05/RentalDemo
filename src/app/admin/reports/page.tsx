"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { cancellationRemark } from "@/lib/booking-finance";

const panel =
  "rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none";
const inp =
  "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-100";
const fmtNpr = (value: number) => `NPR ${Number(value || 0).toLocaleString()}`;
const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const StatCard = ({
  label,
  value,
  color = "",
}: {
  label: string;
  value: string;
  color?: string;
}) => (
  <div className={`${panel} p-4`}>
    <p className="text-xs text-slate-500">{label}</p>
    <p className={`mt-1 text-xl font-extrabold ${color}`}>{value}</p>
  </div>
);

export default function AdminReports() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"fleet" | "vendors">("fleet");
  const [periodPreset, setPeriodPreset] = useState<
    "today" | "this_month" | "all" | "custom"
  >("this_month");
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return iso(d);
  });
  const [toDate, setToDate] = useState(() => iso(new Date()));
  const [bookings, setBookings] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    let bookingQuery = supabase
      .from("bookings")
      .select(
        "id, booking_code, vehicle_id, customer_name, start_date, end_date, created_at, status, base_amount, total_amount, paid_amount, remaining_amount, cancellation_date, cancellation_reason, used_days, refund_due, vehicles(id,name,brand,category,vehicle_number,owner_type,vendor_id,vendor_share_percent,vendors(id,name,email,phone))",
      )
      .order("created_at");
    let settlementQuery = supabase
      .from("vendor_settlements")
      .select("*")
      .order("period_month");
    if (periodPreset !== "all") {
      const periodStart = new Date(`${fromDate}T00:00:00`).toISOString();
      const periodEnd = new Date(`${toDate}T23:59:59.999`).toISOString();
      bookingQuery = bookingQuery
        .gte("created_at", periodStart)
        .lte("created_at", periodEnd);
      settlementQuery = settlementQuery
        .gte("period_month", `${fromDate.slice(0, 7)}-01`)
        .lte("period_month", `${toDate.slice(0, 7)}-01`);
    }
    const [
      { data: bookingRows },
      { data: vehicleRows },
      { data: vendorRows },
      { data: paymentRows },
      { data: settlementRows },
    ] = await Promise.all([
      bookingQuery,
      supabase
        .from("vehicles")
        .select(
          "id,name,brand,category,vehicle_number,owner_type,vendor_id,vendor_share_percent,vendors(id,name,email,phone)",
        )
        .order("name"),
      supabase
        .from("vendors")
        .select("id,name,contact_person,email,phone,status")
        .order("name"),
      supabase
        .from("payments")
        .select("booking_id,amount,status")
        .eq("status", "completed"),
      settlementQuery,
    ]);
    setBookings(bookingRows || []);
    setVehicles(vehicleRows || []);
    setVendors(vendorRows || []);
    setPayments(paymentRows || []);
    setSettlements(settlementRows || []);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, [fromDate, toDate, periodPreset]);

  useEffect(() => {
    const refresh = () => load();
    const channel = supabase
      .channel("admin-reports-finance")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vehicle_bookings" },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payments" },
        refresh,
      )
      .subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      supabase.removeChannel(channel);
    };
  }, [fromDate, toDate, periodPreset]);

  const applyPeriod = (preset: "today" | "this_month" | "all") => {
    const now = new Date();
    if (preset === "today") {
      const today = iso(now);
      setFromDate(today);
      setToDate(today);
    } else if (preset === "this_month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(iso(first));
      setToDate(iso(now));
    }
    setPeriodPreset(preset);
  };

  const fleetRows = useMemo(
    () =>
      bookings.map((booking) => {
        const vehicle =
          booking.vehicles ||
          vehicles.find((v) => v.id === booking.vehicle_id) ||
          {};
        const finalAmount = Number(booking.total_amount || 0);
        const completedPayments = payments
          .filter((payment) => payment.booking_id === booking.id)
          .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
        const paidFinal = Math.min(
          Math.max(Number(booking.paid_amount || 0), completedPayments),
          finalAmount,
        );
        return {
          ...booking,
          vehicle,
          paidFinal,
          dueFinal: Math.max(0, finalAmount - paidFinal),
          owner:
            (vehicle.owner_type || "admin") === "vendor" ? "Vendor" : "Admin",
          vendor: vehicle.vendors?.name || "-",
          remark:
            cancellationRemark(booking) || booking.cancellation_reason || "-",
        };
      }),
    [bookings, vehicles, payments],
  );

  const vendorPayables = useMemo(() => {
    const map: Record<string, any> = {};
    fleetRows
      .filter((row) => row.owner === "Vendor")
      .forEach((row) => {
        const month = `${String(row.created_at || row.start_date).slice(0, 7)}-01`;
        const key = `${row.vehicle.vendor_id}-${month}`;
        if (!map[key])
          map[key] = {
            key,
            vendor_id: row.vehicle.vendor_id,
            vendor_name: row.vendor,
            month,
            bookings: 0,
            gross: 0,
            collected: 0,
            vendorCollected: 0,
            payable: 0,
          };
        map[key].bookings += 1;
        map[key].gross += Number(row.total_amount || 0);
        map[key].collected += row.paidFinal;
        map[key].vendorCollected +=
          (row.paidFinal * Number(row.vehicle.vendor_share_percent || 0)) / 100;
        map[key].payable +=
          (Number(row.total_amount || 0) *
            Number(row.vehicle.vendor_share_percent || 0)) /
          100;
      });
    return Object.values(map).map((row: any) => ({
      ...row,
      settlement: settlements.find(
        (s) => s.vendor_id === row.vendor_id && s.period_month === row.month,
      ),
    }));
  }, [fleetRows, settlements]);

  const vendorSummaries = useMemo(
    () =>
      vendors.map((vendor) => {
        const vendorVehicles = vehicles.filter(
          (vehicle) =>
            vehicle.owner_type === "vendor" && vehicle.vendor_id === vendor.id,
        );
        const vehicleIds = new Set(vendorVehicles.map((vehicle) => vehicle.id));
        const vendorBookings = fleetRows.filter((row) =>
          vehicleIds.has(row.vehicle_id),
        );
        return {
          ...vendor,
          vehicles: vendorVehicles,
          bookingRows: vendorBookings,
          vehicleCount: vendorVehicles.length,
          bookingCount: vendorBookings.length,
          gross: vendorBookings.reduce(
            (sum, row) => sum + Number(row.total_amount || 0),
            0,
          ),
          collected: vendorBookings.reduce(
            (sum, row) => sum + row.paidFinal,
            0,
          ),
          customerDue: vendorBookings.reduce(
            (sum, row) => sum + row.dueFinal,
            0,
          ),
          vendorCollected: vendorBookings.reduce(
            (sum, row) =>
              sum +
              (row.paidFinal * Number(row.vehicle.vendor_share_percent || 0)) /
                100,
            0,
          ),
          payable: vendorBookings.reduce(
            (sum, row) =>
              sum +
              (Number(row.total_amount || 0) *
                Number(row.vehicle.vendor_share_percent || 0)) /
                100,
            0,
          ),
        };
      }),
    [vendors, vehicles, fleetRows],
  );

  const selectedVendor =
    vendorSummaries.find((vendor) => vendor.id === selectedVendorId) || null;

  const adminRows = fleetRows.filter((row) => row.owner === "Admin");
  const vendorRows = fleetRows.filter((row) => row.owner === "Vendor");
  const finalRevenue = fleetRows.reduce(
    (sum, row) => sum + Number(row.total_amount || 0),
    0,
  );
  const collected = fleetRows.reduce((sum, row) => sum + row.paidFinal, 0);
  const customerDue = fleetRows.reduce((sum, row) => sum + row.dueFinal, 0);
  const refundDue = fleetRows.reduce(
    (sum, row) => sum + Number(row.refund_due || 0),
    0,
  );
  const vendorDue = vendorPayables
    .filter((row: any) => row.settlement?.status !== "paid")
    .reduce((sum: number, row: any) => sum + row.payable, 0);
  const adminVehicles = vehicles.filter(
    (vehicle) => (vehicle.owner_type || "admin") === "admin",
  );
  const adminRevenue = adminRows.reduce(
    (sum, row) => sum + Number(row.total_amount || 0),
    0,
  );
  const vendorVehicles = vehicles.filter(
    (vehicle) => vehicle.owner_type === "vendor",
  );
  const vendorBilled = vendorRows.reduce(
    (sum, row) => sum + Number(row.total_amount || 0),
    0,
  );
  const vendorCollected = vendorRows.reduce(
    (sum, row) => sum + row.paidFinal,
    0,
  );
  const vendorCustomerDue = vendorRows.reduce(
    (sum, row) => sum + row.dueFinal,
    0,
  );
  const vendorEarned = vendorRows.reduce(
    (sum, row) =>
      sum +
      (row.paidFinal * Number(row.vehicle.vendor_share_percent || 0)) / 100,
    0,
  );
  const periodLabel =
    periodPreset === "all" ? "All time" : `${fromDate} to ${toDate}`;

  const addHeader = (pdf: jsPDF, title: string) => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.setTextColor(31, 118, 104);
    pdf.text(title, 14, 18);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(90);
    pdf.text(`Period: ${periodLabel}`, 14, 24);
    pdf.text(`Generated: ${new Date().toLocaleString()}`, 14, 29);
  };

  const exportFleetPdf = () => {
    const pdf = new jsPDF({ orientation: "landscape" });
    addHeader(pdf, "Fleet Booking & Revenue Report");
    autoTable(pdf, {
      startY: 35,
      head: [
        [
          "Owner",
          "Vehicle",
          "Booking",
          "Customer",
          "Rental dates",
          "Status",
          "Final amount",
          "Paid",
          "Due",
          "Remark",
        ],
      ],
      body: fleetRows.map((r) => [
        r.owner + (r.owner === "Vendor" ? ` - ${r.vendor}` : ""),
        `${r.vehicle.brand || ""} ${r.vehicle.name || ""}\n${r.vehicle.vehicle_number || ""}`,
        r.booking_code || r.id.slice(0, 8),
        r.customer_name,
        `${r.start_date} to ${r.end_date}`,
        r.status,
        Number(r.total_amount || 0).toLocaleString(),
        r.paidFinal.toLocaleString(),
        r.dueFinal.toLocaleString(),
        r.remark,
      ]),
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [31, 118, 104] },
      columnStyles: { 9: { cellWidth: 44 } },
      didDrawPage: ({ pageNumber }) => {
        pdf.text(`Page ${pageNumber}`, 280, 202);
      },
    });
    const endY = (pdf as any).lastAutoTable.finalY + 8;
    pdf.setFontSize(9);
    pdf.text(
      `Billed: ${fmtNpr(finalRevenue)}   |   Collected: ${fmtNpr(collected)}   |   Customer due: ${fmtNpr(customerDue)}   |   Refund due: ${fmtNpr(refundDue)}   |   Admin: ${adminRows.length} bookings   |   Vendor: ${vendorRows.length} bookings`,
      14,
      endY,
    );
    pdf.save(`fleet-report-${fromDate}-${toDate}.pdf`);
  };

  const exportVendorPdf = () => {
    const pdf = new jsPDF();
    addHeader(pdf, "Monthly Vendor Payment Listing");
    autoTable(pdf, {
      startY: 35,
      head: [
        [
          "Month",
          "Vendor",
          "Bookings",
          "Gross billed",
          "Customer collected",
          "Vendor earned",
          "Vendor payable",
          "Status",
          "Paid on / reference",
        ],
      ],
      body: vendorPayables.map((r: any) => [
        r.month.slice(0, 7),
        r.vendor_name,
        r.bookings,
        Number(r.gross).toLocaleString(),
        Number(r.collected).toLocaleString(),
        Number(r.vendorCollected).toLocaleString(),
        Number(r.payable).toLocaleString(),
        r.settlement?.status || "pending",
        [r.settlement?.paid_on, r.settlement?.payment_reference]
          .filter(Boolean)
          .join(" / ") || "-",
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [31, 118, 104] },
    });
    const endY = (pdf as any).lastAutoTable.finalY + 8;
    pdf.setFontSize(10);
    pdf.text(`Total currently due: ${fmtNpr(vendorDue)}`, 14, endY);
    pdf.save(`vendor-payments-${fromDate.slice(0, 7)}.pdf`);
  };

  const exportOwnerPdf = (owner: "admin" | "vendor", vendorId?: string) => {
    const vendor = vendorId
      ? vendorSummaries.find((item) => item.id === vendorId)
      : null;
    const rows: any[] =
      owner === "admin" ? adminRows : vendor?.bookingRows || [];
    const ownerCollected = rows.reduce((sum, row) => sum + row.paidFinal, 0);
    const vendorEarned = rows.reduce(
      (sum, row) =>
        sum +
        (row.paidFinal * Number(row.vehicle.vendor_share_percent || 0)) / 100,
      0,
    );
    const ownedVehicles: any[] =
      owner === "admin" ? adminVehicles : vendor?.vehicles || [];
    const title =
      owner === "admin"
        ? "Admin-Owned Fleet Report"
        : `${vendor?.name || "Vendor"} Fleet Report`;
    const pdf = new jsPDF({ orientation: "landscape" });
    addHeader(pdf, title);
    pdf.setFontSize(9);
    pdf.setTextColor(60);
    pdf.text(
      `Vehicles: ${ownedVehicles.length}   |   Bookings: ${rows.length}   |   Billed: ${fmtNpr(rows.reduce((sum, row) => sum + Number(row.total_amount || 0), 0))}   |   Collected: ${fmtNpr(ownerCollected)}${vendor ? `   |   Vendor earned: ${fmtNpr(vendorEarned)}` : ""}`,
      14,
      34,
    );
    if (vendor)
      pdf.text(
        `Contact: ${vendor.contact_person || "-"}   |   ${vendor.email || "-"}   |   ${vendor.phone || "-"}`,
        14,
        39,
      );
    autoTable(pdf, {
      startY: vendor ? 44 : 39,
      head: [
        [
          "Vehicle inventory",
          "Registration",
          "Category",
          "Ownership",
          "Vendor share",
        ],
      ],
      body: ownedVehicles.map((vehicle) => [
        `${vehicle.brand || ""} ${vehicle.name || ""}`.trim(),
        vehicle.vehicle_number || "-",
        vehicle.category || "-",
        owner === "admin" ? "Admin" : vendor?.name || "Vendor",
        owner === "vendor"
          ? `${Number(vehicle.vendor_share_percent || 0)}%`
          : "-",
      ]),
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [44, 92, 122] },
    });
    const bookingStartY =
      ((pdf as any).lastAutoTable?.finalY || (vendor ? 44 : 39)) + 7;
    autoTable(pdf, {
      startY: bookingStartY,
      head: [
        [
          "Vehicle",
          "Registration",
          "Share",
          "Booking",
          "Customer",
          "Rental dates",
          "Status",
          "Final amount",
          "Paid",
          "Due",
        ],
      ],
      body: rows.map((row) => [
        `${row.vehicle.brand || ""} ${row.vehicle.name || ""}`.trim(),
        row.vehicle.vehicle_number || "-",
        owner === "vendor"
          ? `${Number(row.vehicle.vendor_share_percent || 0)}%`
          : "-",
        row.booking_code || row.id.slice(0, 8),
        row.customer_name || "-",
        `${row.start_date} to ${row.end_date}`,
        row.status,
        Number(row.total_amount || 0).toLocaleString(),
        row.paidFinal.toLocaleString(),
        row.dueFinal.toLocaleString(),
      ]),
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [31, 118, 104] },
    });
    if (!rows.length) {
      const y = ((pdf as any).lastAutoTable?.finalY || bookingStartY) + 7;
      pdf.text("No bookings were recorded in the selected period.", 14, y);
    }
    pdf.save(
      `${owner === "admin" ? "admin-cars" : `vendor-${(vendor?.name || "report").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}-${fromDate}-${toDate}.pdf`,
    );
  };

  const openVendor = (vendorId: string) => {
    setSelectedVendorId((current) => (current === vendorId ? null : vendorId));
  };

  const markPaid = async (row: any) => {
    const reference = window.prompt("Payment reference (optional)") || "";
    const { error } = await supabase.from("vendor_settlements").upsert(
      {
        vendor_id: row.vendor_id,
        period_month: row.month,
        amount: Math.round(row.payable * 100) / 100,
        status: "paid",
        paid_on: iso(new Date()),
        payment_reference: reference || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "vendor_id,period_month" },
    );
    if (error) return window.alert(error.message);
    await load();
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Business Intelligence
          </p>
          <h2 className="text-[20px] font-extrabold">
            Fleet, Revenue &amp; Vendor Reports
          </h2>
          <p className="mt-1 text-xs text-slate-500">Showing: {periodLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => applyPeriod("today")}
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${periodPreset === "today" ? "bg-slate-800 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 dark:border-white/10"}`}
          >
            Today
          </button>
          <button
            onClick={() => applyPeriod("this_month")}
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${periodPreset === "this_month" ? "bg-slate-800 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 dark:border-white/10"}`}
          >
            This month
          </button>
          <button
            onClick={() => applyPeriod("all")}
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${periodPreset === "all" ? "bg-slate-800 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 dark:border-white/10"}`}
          >
            All time
          </button>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPeriodPreset("custom");
            }}
            className={inp}
          />
          <span className="text-xs text-slate-500">to</span>
          <input
            type="date"
            value={toDate}
            min={fromDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPeriodPreset("custom");
            }}
            className={inp}
          />
          <button
            onClick={tab === "fleet" ? exportFleetPdf : exportVendorPdf}
            className="rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white"
          >
            <span className="material-symbols-outlined mr-1 align-middle text-[16px]">
              picture_as_pdf
            </span>
            Export PDF
          </button>
        </div>
      </header>
      <section className={`${panel} p-3`}>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("fleet")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "fleet" ? "bg-[#1f7668] text-white" : "border border-slate-200 dark:border-white/10"}`}
          >
            Admin &amp; Vendor Cars
          </button>
          <button
            onClick={() => setTab("vendors")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "vendors" ? "bg-[#1f7668] text-white" : "border border-slate-200 dark:border-white/10"}`}
          >
            Vendor Payments
          </button>
        </div>
      </section>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {tab === "fleet" ? (
          <>
            <StatCard label="All fleet billed" value={fmtNpr(finalRevenue)} />
            <StatCard
              label="Payment collected"
              value={fmtNpr(collected)}
              color="text-emerald-600"
            />
            <StatCard
              label="Customer due"
              value={fmtNpr(customerDue)}
              color="text-rose-600"
            />
            <StatCard
              label="Refund due"
              value={fmtNpr(refundDue)}
              color="text-fuchsia-600"
            />
            <StatCard
              label="Admin cars / bookings"
              value={`${adminVehicles.length} / ${adminRows.length}`}
            />
            <StatCard
              label="Vendor cars / bookings"
              value={`${vendorVehicles.length} / ${vendorRows.length}`}
              color="text-indigo-600"
            />
          </>
        ) : (
          <>
            <StatCard label="Vendor cars billed" value={fmtNpr(vendorBilled)} />
            <StatCard
              label="Customer collected"
              value={fmtNpr(vendorCollected)}
              color="text-emerald-600"
            />
            <StatCard
              label="Customer due"
              value={fmtNpr(vendorCustomerDue)}
              color="text-rose-600"
            />
            <StatCard
              label="Vendor share earned"
              value={fmtNpr(vendorEarned)}
              color="text-indigo-600"
            />
            <StatCard
              label="Outstanding vendor payable"
              value={fmtNpr(vendorDue)}
              color="text-amber-600"
            />
            <StatCard
              label="Vendors / cars"
              value={`${vendorSummaries.length} / ${vendorVehicles.length}`}
            />
          </>
        )}
      </section>
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Loading reports...
        </div>
      ) : tab === "fleet" ? (
        <div className="space-y-4">
          <section
            className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Admin-owned fleet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {adminVehicles.length} vehicles · {adminRows.length} bookings ·{" "}
                {fmtNpr(adminRevenue)} billed
              </p>
            </div>
            <button
              onClick={() => exportOwnerPdf("admin")}
              className="rounded-xl border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700"
            >
              <span className="material-symbols-outlined mr-1 align-middle text-[16px]">
                download
              </span>
              Download admin report
            </button>
          </section>
          <section className={`${panel} overflow-x-auto p-4`}>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-slate-500 dark:border-white/10">
                  {[
                    "Owner",
                    "Vehicle",
                    "Booking / Customer",
                    "Dates",
                    "Status",
                    "Final Amount",
                    "Paid",
                    "Customer Due",
                    "Cancellation / Remark",
                  ].map((h) => (
                    <th key={h} className="px-2 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fleetRows.map((r) => (
                  <tr key={r.id} className="border-b dark:border-white/5">
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${r.owner === "Vendor" ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}
                      >
                        {r.owner}
                      </span>
                      {r.owner === "Vendor" && (
                        <button
                          onClick={() => {
                            setTab("vendors");
                            setSelectedVendorId(r.vehicle.vendor_id);
                          }}
                          className="mt-1 block text-left text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          {r.vendor}
                        </button>
                      )}
                    </td>
                    <td className="px-2 py-3 font-semibold">
                      {r.vehicle.brand} {r.vehicle.name}
                      <p className="text-xs font-normal text-slate-500">
                        {r.vehicle.vehicle_number}
                      </p>
                    </td>
                    <td className="px-2 py-3">
                      {r.booking_code}
                      <p className="text-xs text-slate-500">
                        {r.customer_name}
                      </p>
                    </td>
                    <td className="px-2 py-3 text-xs">
                      {r.start_date}
                      <br />
                      {r.end_date}
                    </td>
                    <td className="px-2 py-3 capitalize">{r.status}</td>
                    <td className="px-2 py-3 font-bold">
                      {fmtNpr(r.total_amount)}
                    </td>
                    <td className="px-2 py-3 font-semibold text-emerald-600">
                      {fmtNpr(r.paidFinal)}
                    </td>
                    <td
                      className={`px-2 py-3 font-semibold ${r.dueFinal > 0 ? "text-rose-600" : "text-emerald-600"}`}
                    >
                      {fmtNpr(r.dueFinal)}
                    </td>
                    <td className="max-w-[240px] px-2 py-3 text-xs text-slate-500">
                      {r.remark}
                      {Number(r.refund_due || 0) > 0 && (
                        <p className="mt-1 font-bold text-rose-600">
                          Refund due: {fmtNpr(r.refund_due)}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {fleetRows.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-400">
                No bookings in this period.
              </p>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-4">
          <section className={`${panel} p-4`}>
            <div className="mb-3">
              <h3 className="font-extrabold">Vendors</h3>
              <p className="text-xs text-slate-500">
                Click a vendor to view their vehicles and bookings for the
                selected period.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {vendorSummaries.map((vendor) => (
                <div
                  key={vendor.id}
                  className={`rounded-xl border p-3 ${selectedVendorId === vendor.id ? "border-[#1f7668] bg-emerald-50/60 dark:bg-emerald-950/20" : "border-slate-200 dark:border-white/10"}`}
                >
                  <button
                    onClick={() => openVendor(vendor.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold">{vendor.name}</p>
                        <p className="text-xs text-slate-500">
                          {vendor.contact_person ||
                            vendor.email ||
                            vendor.phone ||
                            "No contact details"}
                        </p>
                      </div>
                      <span className="material-symbols-outlined text-slate-400">
                        {selectedVendorId === vendor.id
                          ? "expand_less"
                          : "expand_more"}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                        <p className="text-lg font-extrabold">
                          {vendor.vehicleCount}
                        </p>
                        <p className="text-[10px] text-slate-500">Vehicles</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                        <p className="text-lg font-extrabold">
                          {vendor.bookingCount}
                        </p>
                        <p className="text-[10px] text-slate-500">Bookings</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                        <p className="truncate text-sm font-extrabold text-emerald-600">
                          {fmtNpr(vendor.collected)}
                        </p>
                        <p className="text-[10px] text-slate-500">Collected</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                        <p className="truncate text-sm font-extrabold text-amber-600">
                          {fmtNpr(vendor.payable)}
                        </p>
                        <p className="text-[10px] text-slate-500">Payable</p>
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => exportOwnerPdf("vendor", vendor.id)}
                    className="mt-3 w-full rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-700"
                  >
                    <span className="material-symbols-outlined mr-1 align-middle text-[15px]">
                      picture_as_pdf
                    </span>
                    Download vendor report
                  </button>
                </div>
              ))}
              {vendorSummaries.length === 0 && (
                <p className="py-6 text-sm text-slate-400">
                  No vendors have been added yet.
                </p>
              )}
            </div>
          </section>
          {selectedVendor && (
            <section className={`${panel} p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Vendor details
                  </p>
                  <h3 className="text-lg font-extrabold">
                    {selectedVendor.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {[
                      selectedVendor.contact_person,
                      selectedVendor.email,
                      selectedVendor.phone,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "No contact details"}
                  </p>
                </div>
                <button
                  onClick={() => exportOwnerPdf("vendor", selectedVendor.id)}
                  className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                >
                  Download PDF
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <p className="text-xs text-slate-500">Gross billed</p>
                  <p className="font-extrabold">
                    {fmtNpr(selectedVendor.gross)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <p className="text-xs text-slate-500">Customer collected</p>
                  <p className="font-extrabold text-emerald-600">
                    {fmtNpr(selectedVendor.collected)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <p className="text-xs text-slate-500">Vendor share earned</p>
                  <p className="font-extrabold text-indigo-600">
                    {fmtNpr(selectedVendor.vendorCollected)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <p className="text-xs text-slate-500">Customer due</p>
                  <p className="font-extrabold text-rose-600">
                    {fmtNpr(selectedVendor.customerDue)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                  <p className="text-xs text-slate-500">Vendor payable</p>
                  <p className="font-extrabold text-amber-600">
                    {fmtNpr(selectedVendor.payable)}
                  </p>
                </div>
              </div>
              {selectedVendor.vehicles.some(
                (vehicle: any) =>
                  Number(vehicle.vendor_share_percent || 0) <= 0,
              ) && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  One or more vendor vehicles have a 0% vendor share. Their
                  billed and customer-collected values are included, but vendor
                  earned/payable stays zero until a share percentage is set in
                  Admin Vehicles.
                </div>
              )}
              <h4 className="mt-5 text-sm font-bold">
                Vehicles ({selectedVendor.vehicleCount})
              </h4>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {selectedVendor.vehicles.map((vehicle: any) => (
                  <div
                    key={vehicle.id}
                    className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                  >
                    <p className="font-semibold">
                      {vehicle.brand} {vehicle.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {vehicle.vehicle_number || "No registration"} ·{" "}
                      {vehicle.category || "Uncategorised"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-indigo-600">
                      Vendor share: {Number(vehicle.vendor_share_percent || 0)}%
                    </p>
                  </div>
                ))}
                {!selectedVendor.vehicleCount && (
                  <p className="text-sm text-slate-400">
                    No vehicles assigned to this vendor.
                  </p>
                )}
              </div>
              <h4 className="mt-5 text-sm font-bold">
                Bookings ({selectedVendor.bookingCount})
              </h4>
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-slate-500 dark:border-white/10">
                      {[
                        "Vehicle",
                        "Booking / Customer",
                        "Dates",
                        "Status",
                        "Final Amount",
                        "Paid",
                        "Customer Due",
                        "Vendor Share",
                      ].map((heading) => (
                        <th key={heading} className="px-2 py-2">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedVendor.bookingRows.map((row: any) => (
                      <tr key={row.id} className="border-b dark:border-white/5">
                        <td className="px-2 py-3 font-semibold">
                          {row.vehicle.brand} {row.vehicle.name}
                          <p className="text-xs font-normal text-slate-500">
                            {row.vehicle.vehicle_number}
                          </p>
                        </td>
                        <td className="px-2 py-3">
                          {row.booking_code}
                          <p className="text-xs text-slate-500">
                            {row.customer_name}
                          </p>
                        </td>
                        <td className="px-2 py-3 text-xs">
                          {row.start_date}
                          <br />
                          {row.end_date}
                        </td>
                        <td className="px-2 py-3 capitalize">{row.status}</td>
                        <td className="px-2 py-3 font-bold">
                          {fmtNpr(row.total_amount)}
                        </td>
                        <td className="px-2 py-3 font-bold text-emerald-600">
                          {fmtNpr(row.paidFinal)}
                        </td>
                        <td
                          className={`px-2 py-3 font-bold ${row.dueFinal > 0 ? "text-rose-600" : "text-emerald-600"}`}
                        >
                          {fmtNpr(row.dueFinal)}
                        </td>
                        <td className="px-2 py-3 font-bold text-amber-600">
                          {fmtNpr(
                            (Number(row.total_amount || 0) *
                              Number(row.vehicle.vendor_share_percent || 0)) /
                              100,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!selectedVendor.bookingCount && (
                  <p className="py-5 text-center text-sm text-slate-400">
                    No bookings for this vendor in the selected period.
                  </p>
                )}
              </div>
            </section>
          )}
          <section className={`${panel} overflow-x-auto p-4`}>
            <h3 className="mb-2 font-extrabold">Monthly payment listing</h3>
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-slate-500 dark:border-white/10">
                  {[
                    "Month",
                    "Vendor",
                    "Bookings",
                    "Gross Billed",
                    "Customer Collected",
                    "Vendor Earned",
                    "Vendor Payable",
                    "Status",
                    "Action",
                  ].map((h) => (
                    <th key={h} className="px-2 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vendorPayables.map((r: any) => (
                  <tr key={r.key} className="border-b dark:border-white/5">
                    <td className="px-2 py-3 font-semibold">
                      {r.month.slice(0, 7)}
                    </td>
                    <td className="px-2 py-3">
                      <button
                        onClick={() => openVendor(r.vendor_id)}
                        className="font-semibold text-indigo-700 hover:underline"
                      >
                        {r.vendor_name}
                      </button>
                    </td>
                    <td className="px-2 py-3">{r.bookings}</td>
                    <td className="px-2 py-3">{fmtNpr(r.gross)}</td>
                    <td className="px-2 py-3 font-bold text-emerald-600">
                      {fmtNpr(r.collected)}
                    </td>
                    <td className="px-2 py-3 font-bold text-indigo-600">
                      {fmtNpr(r.vendorCollected)}
                    </td>
                    <td className="px-2 py-3 font-bold text-amber-600">
                      {fmtNpr(r.payable)}
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${r.settlement?.status === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
                      >
                        {r.settlement?.status || "pending"}
                      </span>
                      {r.settlement?.paid_on && (
                        <p className="mt-1 text-xs text-slate-500">
                          {r.settlement.paid_on}
                        </p>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      {r.settlement?.status !== "paid" ? (
                        <button
                          onClick={() => markPaid(r)}
                          className="rounded-lg bg-[#1f7668] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Mark paid
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {r.settlement.payment_reference || "Recorded"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {vendorPayables.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-400">
                No vendor-owned bookings in this period.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
