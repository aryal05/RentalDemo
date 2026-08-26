import { calculateAutoDiscount } from "@/lib/validations";

const DAY_MS = 86_400_000;

export const rentalDays = (startDate: string, endDate: string) => {
  if (!startDate || !endDate) return 1;
  return Math.max(
    1,
    Math.floor(
      (Date.parse(`${endDate}T00:00:00Z`) -
        Date.parse(`${startDate}T00:00:00Z`)) /
        DAY_MS,
    ) + 1,
  );
};

export const calculateCancellation = (
  booking: any,
  cancellationDate: string,
) => {
  const originalDays = rentalDays(booking.start_date, booking.end_date);
  const usedDays = rentalDays(booking.start_date, cancellationDate);
  const originalBase = Number(
    booking.original_base_amount ??
      booking.base_amount ??
      booking.total_amount ??
      0,
  );
  const dailyRate = originalDays > 0 ? originalBase / originalDays : 0;
  const baseAmount = Math.round(dailyRate * usedDays * 100) / 100;
  const discountAmount = Math.min(
    baseAmount,
    Number(calculateAutoDiscount(usedDays) || 0),
  );
  const serviceFee = Number(booking.service_fee || 0);
  const taxAmount = Number(booking.tax_amount || 0);
  const totalAmount = Math.max(
    0,
    Math.round((baseAmount + serviceFee + taxAmount - discountAmount) * 100) /
      100,
  );
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const refundDue = Math.max(0, paidAmount - totalAmount);

  return {
    originalDays,
    usedDays,
    dailyRate,
    baseAmount,
    discountAmount,
    totalAmount,
    paidAmount,
    remainingAmount,
    refundDue,
  };
};

export const calculateBookingReschedule = (
  booking: any,
  startDate: string,
  endDate: string,
) => {
  const previousDays = rentalDays(booking.start_date, booking.end_date);
  const newDays = rentalDays(startDate, endDate);
  const previousBase = Number(booking.base_amount ?? booking.total_amount ?? 0);
  const dailyRate = previousDays > 0 ? previousBase / previousDays : 0;
  const baseAmount = Math.round(dailyRate * newDays * 100) / 100;
  const discountAmount = Math.min(
    baseAmount,
    Number(calculateAutoDiscount(newDays) || 0),
  );
  const serviceFee = Number(booking.service_fee || 0);
  const taxAmount = Number(booking.tax_amount || 0);
  const totalAmount = Math.max(
    0,
    Math.round((baseAmount + serviceFee + taxAmount - discountAmount) * 100) /
      100,
  );
  const paidAmount = Number(booking.paid_amount || 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);
  const refundDue = Math.max(0, paidAmount - totalAmount);
  return {
    previousDays,
    newDays,
    dailyRate,
    baseAmount,
    discountAmount,
    serviceFee,
    taxAmount,
    totalAmount,
    paidAmount,
    remainingAmount,
    refundDue,
  };
};

export const cancellationRemark = (booking: any) => {
  if (booking?.status !== "cancelled" || !booking?.cancellation_date) return "";
  return `Cancelled on ${new Date(`${booking.cancellation_date}T00:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })} after ${booking.used_days || rentalDays(booking.start_date, booking.cancellation_date)} rental day(s).`;
};
