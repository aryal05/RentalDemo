'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { KeyRound, Car, Calendar, User, CreditCard, MapPin, Phone, Mail, CheckCircle, Clock, AlertCircle } from 'lucide-react';

const COMPANY = {
  name: 'A.S. MOBILITY PVT. LTD.',
  tagline: 'DRIVE | RENT | TRUST',
  address: 'Banasthali, Kathmandu, Nepal',
  website: 'www.asselfdrive.com',
  email: 'info@asselfdrive.com',
  phone: '+977 970-452-0781',
};

// Logo component with fallback
function CompanyLogo({ className = "w-12 h-12" }: { className?: string }) {
  const [hasError, setHasError] = useState(false);
  
  if (hasError) {
    // Fallback to icon when logo is not found
    return (
      <div className={`${className} bg-[#1f7668] rounded-full flex items-center justify-center`}>
        <KeyRound className="w-6 h-6 text-white" />
      </div>
    );
  }
  
  return (
    <img 
      src="/assets/images/ASMOBILITY.jpeg" 
      alt="A.S. Mobility" 
      className={`${className} object-cover rounded-full border-2 border-[#1a5a8a]/20`}
      onError={() => setHasError(true)}
    />
  );
}

const formatRs = (n: number) => `NPR ${(n || 0).toLocaleString('en-IN')}`;
const formatDate = (d: string) => d ? new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const formatDateTime = (d: string) => d ? new Date(d).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export default function BillPage() {
  const params = useParams();
  const bookingId = params.id as string;
  const [booking, setBooking] = useState<any>(null);
  const [vehicle, setVehicle] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBookingDetails();
  }, [bookingId]);

  const fetchBookingDetails = async () => {
    setLoading(true);
    setError(null);

    try {
      // First try to find by booking_code
      let { data: bookingData, error: bookingError } = await supabase
        .from('bookings')
        .select('*')
        .eq('booking_code', bookingId)
        .single();

      // If not found by booking_code, try by id
      if (bookingError || !bookingData) {
        const { data: bookingById, error: byIdError } = await supabase
          .from('bookings')
          .select('*')
          .eq('id', bookingId)
          .single();

        if (byIdError || !bookingById) {
          // Also try invoice_data column for legacy invoices
          const { data: byInvoice } = await supabase
            .from('bookings')
            .select('*')
            .ilike('invoice_data', `%${bookingId}%`)
            .single();

          if (byInvoice) {
            bookingData = byInvoice;
          } else {
            setError('Booking not found. Please check the booking reference.');
            setLoading(false);
            return;
          }
        } else {
          bookingData = bookingById;
        }
      }

      setBooking(bookingData);

      // Fetch vehicle details
      if (bookingData.vehicle_id) {
        const { data: vehicleData } = await supabase
          .from('vehicles')
          .select('*')
          .eq('id', bookingData.vehicle_id)
          .single();

        setVehicle(vehicleData);
      }
    } catch (err) {
      console.error('Error fetching booking:', err);
      setError('Failed to load booking details. Please try again.');
    }

    setLoading(false);
  };

  const getStatusBadge = (status: string) => {
    const statusStyles: Record<string, { bg: string; text: string; icon: any }> = {
      pending: { bg: 'bg-amber-100', text: 'text-amber-700', icon: Clock },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-700', icon: CheckCircle },
      active: { bg: 'bg-green-100', text: 'text-green-700', icon: Car },
      completed: { bg: 'bg-gray-100', text: 'text-gray-700', icon: CheckCircle },
      cancelled: { bg: 'bg-red-100', text: 'text-red-700', icon: AlertCircle },
    };
    const style = statusStyles[status] || statusStyles.pending;
    const Icon = style.icon;
    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-semibold ${style.bg} ${style.text}`}>
        <Icon size={14} />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getPaymentStatus = () => {
    if (!booking) return { label: 'Unknown', color: 'text-gray-600' };
    const total = Number(booking.total_amount || 0);
    const paid = Number(booking.paid_amount || 0);
    const remaining = total - paid;

    if (remaining <= 0) return { label: 'Paid in Full', color: 'text-green-600' };
    if (paid > 0) return { label: 'Partially Paid', color: 'text-amber-600' };
    return { label: 'Payment Pending', color: 'text-red-600' };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1f7668]/10 to-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#1f7668] border-t-transparent mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading booking details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-white flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="bg-red-100 rounded-full p-4 w-fit mx-auto">
            <AlertCircle className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">Booking Not Found</h1>
          <p className="mt-2 text-gray-600">{error}</p>
          <p className="mt-4 text-sm text-gray-500">Reference: {bookingId}</p>
        </div>
      </div>
    );
  }

  const total = Number(booking?.total_amount || 0);
  const paid = Number(booking?.paid_amount || 0);
  const remaining = Math.max(0, total - paid);
  const paymentStatus = getPaymentStatus();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1f7668]/5 to-white py-6 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <CompanyLogo className="w-12 h-12" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">{COMPANY.name}</h1>
                <p className="text-xs font-semibold text-[#1f7668] tracking-wider">{COMPANY.tagline}</p>
                <p className="text-sm text-gray-500">{COMPANY.address}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Booking Reference</p>
              <p className="text-lg font-bold text-[#1f7668]">{booking?.booking_code || bookingId?.slice(0, 12)}</p>
            </div>
          </div>
        </div>

        {booking?.status === 'cancelled' && booking?.cancellation_date && (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">
            <p className="text-xs font-bold uppercase tracking-wider">Cancellation adjustment</p>
            <p className="mt-1 font-semibold">Cancelled on {formatDateTime(booking.cancellation_date)} after {booking.used_days || 1} rental day(s).</p>
            {booking.cancellation_reason && <p className="mt-1 text-sm">Remark: {booking.cancellation_reason}</p>}
            <p className="mt-2 text-sm">The total below is the final prorated bill.</p>
          </div>
        )}

        {/* Booking Status */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Booking Status</p>
              {getStatusBadge(booking?.status || 'pending')}
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Payment Status</p>
              <p className={`font-bold ${paymentStatus.color}`}>{paymentStatus.label}</p>
            </div>
          </div>
        </div>

        {/* Vehicle Details */}
        {vehicle && (
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
            <div className="flex items-center gap-2 mb-4">
              <Car className="w-5 h-5 text-[#1f7668]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Vehicle Details</h2>
            </div>
            <div className="flex gap-4">
              {vehicle.primary_image_url && (
                <img
                  src={vehicle.primary_image_url}
                  alt={vehicle.name}
                  className="w-24 h-20 object-cover rounded-xl"
                />
              )}
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900">{vehicle.name}</h3>
                <p className="text-sm text-gray-600">{vehicle.brand} {vehicle.model}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="bg-gray-100 px-2 py-1 rounded text-xs font-medium">{vehicle.vehicle_number}</span>
                  <span className="bg-gray-100 px-2 py-1 rounded text-xs font-medium">{vehicle.category}</span>
                  {vehicle.color && <span className="bg-gray-100 px-2 py-1 rounded text-xs font-medium">{vehicle.color}</span>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Customer Details */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-5 h-5 text-[#1f7668]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Customer Details</h2>
          </div>
          <div className="space-y-3">
            <p className="text-lg font-bold text-gray-900">{booking?.customer_name || 'N/A'}</p>
            {booking?.customer_phone && (
              <a href={`tel:${booking.customer_phone}`} className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#1f7668]">
                <Phone size={14} /> {booking.customer_phone}
              </a>
            )}
            {booking?.customer_email && (
              <a href={`mailto:${booking.customer_email}`} className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#1f7668]">
                <Mail size={14} /> {booking.customer_email}
              </a>
            )}
            {booking?.customer_address && (
              <p className="flex items-center gap-2 text-sm text-gray-600">
                <MapPin size={14} /> {booking.customer_address}
              </p>
            )}
          </div>
        </div>

        {/* Trip Details */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-[#1f7668]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Trip Details</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-500">Pickup</p>
              <p className="font-semibold text-gray-900">{formatDateTime(booking?.start_date)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Drop-off</p>
              <p className="font-semibold text-gray-900">{formatDateTime(booking?.end_date)}</p>
            </div>
            {booking?.pickup_location && (
              <div className="col-span-2">
                <p className="text-xs text-gray-500">Location</p>
                <p className="font-semibold text-gray-900">{booking.pickup_location}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-500">Drive Type</p>
              <p className="font-semibold text-gray-900">
                {booking?.driver_option?.includes('with') ? 'With Driver' : 'Self Drive'}
              </p>
            </div>
            {booking?.rental_type && (
              <div>
                <p className="text-xs text-gray-500">Rental Type</p>
                <p className="font-semibold text-gray-900 capitalize">{booking.rental_type.replace('_', ' ')}</p>
              </div>
            )}
          </div>
        </div>

        {/* Payment Summary */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <CreditCard className="w-5 h-5 text-[#1f7668]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Payment Summary</h2>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Total Amount</span>
              <span className="font-bold text-gray-900">{formatRs(total)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Amount Paid</span>
              <span className="font-bold text-green-600">{formatRs(paid)}</span>
            </div>
            {remaining > 0 && (
              <div className="flex justify-between text-sm pt-2 border-t border-gray-200">
                <span className="text-gray-600 font-semibold">Balance Due</span>
                <span className="font-bold text-red-600">{formatRs(remaining)}</span>
              </div>
            )}
            {remaining <= 0 && paid > 0 && (
              <div className="flex justify-between text-sm pt-2 border-t border-gray-200">
                <span className="text-green-600 font-semibold">Status</span>
                <span className="font-bold text-green-600">✓ PAID IN FULL</span>
              </div>
            )}
            {Number(booking?.refund_due || 0) > 0 && (
              <div className="flex justify-between border-t border-red-200 pt-2 text-sm"><span className="font-semibold text-red-600">Refund Due</span><span className="font-bold text-red-600">{formatRs(booking.refund_due)}</span></div>
            )}
          </div>
        </div>

        {/* Company Contact */}
        <div className="bg-[#1f7668] rounded-2xl shadow-lg p-6 text-white text-center">
          <h3 className="font-bold mb-2">Need Help?</h3>
          <p className="text-sm opacity-90 mb-3">Contact us for any queries about your booking</p>
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            <a href={`tel:${COMPANY.phone}`} className="flex items-center gap-1 hover:underline">
              <Phone size={14} /> {COMPANY.phone}
            </a>
            <a href={`mailto:${COMPANY.email}`} className="flex items-center gap-1 hover:underline">
              <Mail size={14} /> {COMPANY.email}
            </a>
          </div>
          <p className="text-xs mt-4 opacity-75">{COMPANY.website}</p>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-6">
          This is a verified booking from {COMPANY.name}
        </p>
      </div>
    </div>
  );
}
