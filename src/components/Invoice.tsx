'use client';

import { useState, useRef, createContext, useContext } from 'react';
import { useReactToPrint } from 'react-to-print';
import { KeyRound, Edit2, Download, X, Plus, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';

const COMPANY = {
  name: 'ASSELF DRIVE',
  address: 'Banasthali, Kathmandu, Nepal',
  website: 'www.asselfdrive.com',
  email: 'info@asselfdrive.com',
  phone: '+977 970-452-0781',
};

// Edit mode is shared via context so EditableField can live at module scope.
// (Defining EditableField inside the component caused inputs to remount on every
//  keystroke and lose focus after a single character.)
const EditModeContext = createContext(false);

const EditableField = ({ value, onChange, type = 'text', className = '', placeholder = '' }: { value: any, onChange: (v: any) => void, type?: string, className?: string, placeholder?: string }) => {
  const editMode = useContext(EditModeContext);
  if (editMode) {
    return (
      <input
        type={type}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full border border-gray-400 px-1 py-0.5 text-sm rounded-none ${className}`}
        placeholder={placeholder}
      />
    );
  }
  return <span className={className}>{value || '-'}</span>;
};

const TERMS = [
  'Valid driving license required for self-drive rentals.',
  'Vehicle is for personal use only. Commercial, public or rental use prohibited.',
  'No illegal activities, off-road driving, or racing allowed.',
  'Renter is liable for all traffic fines and violations.',
  'Renter responsible for damages due to negligence or reckless driving.',
  'In case of breakdown or accident, inform company immediately.',
  'Damages not covered by insurance must be paid by renter.',
  'In case of damage or accident, rental charges apply for repair.',
  'If renter fails to pay dues, company may recover via security cheque.',
  'If renter is unreachable after accident, company may use security cheque.',
  'Extension/cancellation must be informed 24 hrs prior. Late penalty: NPR 500/hour.',
  'NPR 1,000 cleaning fee applies for excessively dirty vehicle.',
  'Advance payment confirms booking. Cancellation charges apply.',
  'Vehicle must be returned with same fuel level; otherwise charges apply.',
  'Vehicle must be returned by 7:00 PM. Late fee: NPR 800/hour.',
  'Next day processing at 7:00 AM.',
];

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    Paid: 'bg-green-100 text-green-800',
    Unpaid: 'bg-red-100 text-red-800',
    Partial: 'bg-yellow-100 text-yellow-800',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-bold rounded-none ${styles[status] || styles.Unpaid}`}>
      {status}
    </span>
  );
}

const formatRs = (n: number) => `Rs. ${(n || 0).toLocaleString('en-IN')}`;

interface LineItem {
  description: string;
  qty: string;
  rate: number;
}

interface Payment {
  status: string;
  method: string;
  paid: number;
  discount: number;
  remarks: string;
}

interface Customer {
  name: string;
  contact: string;
  address: string;
  dob: string;
  license: string;
}

interface Vehicle {
  name: string;
  plateNo: string;
  type: string;
  color: string;
  seat: string;
}

interface Booking {
  pickup: string;
  dropoff: string;
  location: string;
  purpose: string;
  driveType: string;
  rentalType: string;
}

interface InvoiceData {
  invoiceNumber: string;
  bookingRef: string;
  issueDate: string;
  customer: Customer;
  vehicle: Vehicle;
  booking: Booking;
  lineItems: LineItem[];
  payment: Payment;
}

interface InvoiceProps {
  booking: InvoiceData;
  onSave?: (updatedBooking: InvoiceData) => void;
}

export default function Invoice({ booking: initialBooking, onSave }: InvoiceProps) {
  const [editMode, setEditMode] = useState(false);
  const [booking, setBooking] = useState<InvoiceData>(initialBooking);
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Invoice-${booking.invoiceNumber}`,
  } as any);

  // Fallback PDF download for mobile devices
  const handleDownloadPDF = () => {
    // Check if we're on mobile or if print doesn't work well
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    
    if (isMobile) {
      // Generate PDF using jsPDF for mobile
      const doc = new jsPDF();
      const pw = doc.internal.pageSize.getWidth();
      const m = 15;
      let y = 15;

      // Company header
      doc.setFontSize(16);
      doc.setTextColor(31, 118, 104);
      doc.text(COMPANY.name, pw / 2, y, { align: 'center' });
      y += 5;
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(COMPANY.address, pw / 2, y, { align: 'center' });
      y += 4;
      doc.text(`${COMPANY.website} | ${COMPANY.email} | ${COMPANY.phone}`, pw / 2, y, { align: 'center' });
      y += 6;
      doc.setDrawColor(31, 118, 104);
      doc.line(m, y, pw - m, y);
      y += 8;

      // Invoice title
      doc.setFontSize(12);
      doc.setTextColor(30);
      doc.text('CAR RENTAL INVOICE', pw / 2, y, { align: 'center' });
      y += 6;
      doc.setFontSize(14);
      doc.text(booking.invoiceNumber, pw / 2, y, { align: 'center' });
      y += 8;

      // Booking info
      doc.setFontSize(9);
      doc.text(`Booking Ref: ${booking.bookingRef}`, m, y);
      doc.text(`Date: ${booking.issueDate}`, pw - m, y, { align: 'right' });
      y += 10;

      // Customer details
      doc.setFillColor(245, 245, 245);
      doc.rect(m, y, (pw - m * 2) / 2 - 2, 28, 'F');
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text('CUSTOMER', m + 3, y + 5);
      doc.setTextColor(30);
      doc.setFontSize(9);
      doc.text(booking.customer?.name || 'N/A', m + 3, y + 11);
      doc.text(booking.customer?.contact || '', m + 3, y + 16);
      doc.text(booking.customer?.address || '', m + 3, y + 21);

      // Vehicle details
      doc.setFillColor(245, 245, 245);
      doc.rect(m + (pw - m * 2) / 2 + 2, y, (pw - m * 2) / 2 - 2, 28, 'F');
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text('VEHICLE', m + (pw - m * 2) / 2 + 5, y + 5);
      doc.setTextColor(30);
      doc.setFontSize(9);
      doc.text(booking.vehicle?.name || '', m + (pw - m * 2) / 2 + 5, y + 11);
      doc.text(`Plate: ${booking.vehicle?.plateNo || ''}`, m + (pw - m * 2) / 2 + 5, y + 16);
      doc.text(booking.vehicle?.type || '', m + (pw - m * 2) / 2 + 5, y + 21);
      y += 34;

      // Line items table
      doc.setFillColor(30, 30, 30);
      doc.rect(m, y, pw - m * 2, 7, 'F');
      doc.setTextColor(255);
      doc.setFontSize(8);
      doc.text('Description', m + 3, y + 5);
      doc.text('Qty', m + 90, y + 5);
      doc.text('Rate', m + 115, y + 5);
      doc.text('Amount', pw - m - 3, y + 5, { align: 'right' });
      y += 9;

      doc.setTextColor(30);
      let subtotal = 0;
      (booking.lineItems || []).forEach((item: LineItem) => {
        const days = parseFloat(item.qty) || 0;
        const amount = days * (item.rate || 0);
        subtotal += amount;
        doc.text(item.description || '', m + 3, y + 4);
        doc.text(item.qty || '', m + 90, y + 4);
        doc.text(`Rs. ${(item.rate || 0).toLocaleString()}`, m + 115, y + 4);
        doc.text(`Rs. ${amount.toLocaleString()}`, pw - m - 3, y + 4, { align: 'right' });
        y += 7;
      });

      // Totals
      y += 5;
      const discount = booking.payment?.discount || 0;
      const grandTotal = subtotal - discount;
      const paid = booking.payment?.paid || 0;

      doc.text(`Subtotal: Rs. ${subtotal.toLocaleString()}`, pw - m - 3, y, { align: 'right' });
      y += 5;
      if (discount > 0) {
        doc.setTextColor(200, 0, 0);
        doc.text(`Discount: Rs. ${discount.toLocaleString()}`, pw - m - 3, y, { align: 'right' });
        y += 5;
      }
      doc.setTextColor(30);
      doc.setFontSize(10);
      doc.text(`Grand Total: Rs. ${grandTotal.toLocaleString()}`, pw - m - 3, y, { align: 'right' });
      y += 7;
      doc.setFontSize(9);
      doc.setTextColor(0, 150, 0);
      doc.text(`Paid: Rs. ${paid.toLocaleString()}`, pw - m - 3, y, { align: 'right' });
      y += 5;
      if (grandTotal - paid > 0) {
        doc.setTextColor(200, 0, 0);
        doc.text(`Balance Due: Rs. ${(grandTotal - paid).toLocaleString()}`, pw - m - 3, y, { align: 'right' });
      } else {
        doc.setTextColor(0, 150, 0);
        doc.text('PAID IN FULL', pw - m - 3, y, { align: 'right' });
      }

      // Save PDF
      doc.save(`Invoice-${booking.invoiceNumber}.pdf`);
    } else {
      // Use print for desktop
      handlePrint();
    }
  };
  
  const handleDoneEditing = () => {
    setEditMode(false);
    if (onSave) {
      onSave(booking);
    }
  };

  const updateBooking = (path: string, value: any) => {
    setBooking((prev) => {
      const keys = path.split('.');
      const updated = { ...prev };
      let current: any = updated;
      for (let i = 0; i < keys.length - 1; i++) {
        current[keys[i]] = { ...current[keys[i]] };
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = value;
      return updated;
    });
  };

  const addLineItem = () => {
    const newItems = [...(booking.lineItems || []), { description: '', qty: '', rate: 0 }];
    updateBooking('lineItems', newItems);
  };

  const removeLineItem = (idx: number) => {
    const newItems = booking.lineItems.filter((_, i) => i !== idx);
    updateBooking('lineItems', newItems);
  };

  const updateLineItem = (idx: number, field: string, value: any) => {
    const newItems = booking.lineItems.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    updateBooking('lineItems', newItems);
  };

  const calculateAmount = (qty: string, rate: number) => {
    const days = parseFloat(qty) || 0;
    return days * (rate || 0);
  };

  const subtotal = booking.lineItems?.reduce((sum, item) => sum + calculateAmount(item.qty, item.rate), 0) || 0;
  const discount = booking.payment?.discount || 0;
  const grandTotal = subtotal - discount;
  const paidAmount = booking.payment?.paid || 0;
  const remaining = Math.max(0, grandTotal - paidAmount);

  return (
    <EditModeContext.Provider value={editMode}>
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-2 sm:p-4 font-sans">
      <div className="max-w-[794px] mx-auto mb-3 sm:mb-4 flex flex-wrap gap-2 print:hidden">
        <button
          onClick={() => editMode ? handleDoneEditing() : setEditMode(true)}
          className={`flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 font-bold text-xs sm:text-sm rounded-none ${
            editMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800 border border-gray-300 dark:bg-gray-700 dark:text-white dark:border-gray-600'
          }`}
        >
          {editMode ? <X size={14} /> : <Edit2 size={14} />}
          {editMode ? 'Done' : 'Edit Invoice'}
        </button>
        <button
          onClick={handleDownloadPDF}
          className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-[#1f7668] text-white font-bold text-xs sm:text-sm rounded-none hover:bg-[#185f54]"
        >
          <Download size={14} />
          Download PDF
        </button>
      </div>

      {/* Invoice container - always white background for print-ready look */}
      <div
        ref={printRef}
        className="max-w-[794px] mx-auto bg-white p-4 sm:p-8 shadow-lg print:shadow-none print:p-0 overflow-x-auto"
        style={{ fontFamily: '"DM Mono", monospace', colorScheme: 'light' }}
      >
        <div className="flex flex-wrap justify-between items-center text-[10px] sm:text-xs text-gray-500 mb-4 border-b border-gray-200 pb-2 gap-2">
          <div className="flex flex-wrap gap-2 sm:gap-4">
            <span>{COMPANY.website}</span>
            <span className="hidden sm:inline">{COMPANY.email}</span>
            <span>{COMPANY.phone}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start mb-6 gap-4">
          <div className="flex items-start gap-2 sm:gap-3">
            <div className="bg-[#1f7668] p-1.5 sm:p-2 rounded-none">
              <KeyRound className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-gray-900">{COMPANY.name}</h1>
              <p className="text-xs sm:text-sm text-gray-600">{COMPANY.address}</p>
            </div>
          </div>

          <div className="text-left sm:text-right w-full sm:w-auto">
            <p className="text-[10px] sm:text-xs uppercase tracking-widest font-bold text-gray-500 mb-1">CAR RENTAL INVOICE</p>
            <h2 className="text-xl sm:text-3xl font-black text-gray-900">{booking.invoiceNumber}</h2>
            <div className="mt-2 text-xs sm:text-sm">
              <p><span className="text-gray-500">Booking Ref:</span> <span className="font-semibold">{booking.bookingRef}</span></p>
              <p><span className="text-gray-500">Issue Date:</span> <span className="font-semibold">{booking.issueDate}</span></p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-0 mb-6">
          <div className="border border-black p-4">
            <div className="text-xs uppercase tracking-widest font-bold bg-gray-100 px-3 py-1 -mx-4 -mt-4 mb-3">
              Customer
            </div>
            <div className="space-y-1 text-sm">
              <p><span className="text-gray-500 w-16 inline-block">Name:</span> 
                <EditableField value={booking.customer?.name} onChange={(v) => updateBooking('customer.name', v)} />
              </p>
              <p><span className="text-gray-500 w-16 inline-block">Contact:</span> 
                <EditableField value={booking.customer?.contact} onChange={(v) => updateBooking('customer.contact', v)} />
              </p>
              <p><span className="text-gray-500 w-16 inline-block">Address:</span> 
                <EditableField value={booking.customer?.address} onChange={(v) => updateBooking('customer.address', v)} />
              </p>
              <p><span className="text-gray-500 w-16 inline-block">DOB:</span> 
                <EditableField value={booking.customer?.dob} onChange={(v) => updateBooking('customer.dob', v)} />
              </p>
              <p><span className="text-gray-500 w-16 inline-block">License:</span> 
                <EditableField value={booking.customer?.license} onChange={(v) => updateBooking('customer.license', v)} />
              </p>
            </div>
          </div>

          <div className="border border-black border-l-0 p-4">
            <div className="text-xs uppercase tracking-widest font-bold bg-gray-100 px-3 py-1 -mx-4 -mt-4 mb-3">
              Vehicle Details
            </div>
            <div className="space-y-1 text-sm">
              <p><span className="text-gray-500 w-20 inline-block">Vehicle:</span> 
                <EditableField value={booking.vehicle?.name} onChange={(v) => updateBooking('vehicle.name', v)} />
              </p>
              <p><span className="text-gray-500 w-20 inline-block">Plate No.:</span> 
                <EditableField value={booking.vehicle?.plateNo} onChange={(v) => updateBooking('vehicle.plateNo', v)} />
              </p>
              <p><span className="text-gray-500 w-20 inline-block">Type:</span> 
                <EditableField value={booking.vehicle?.type} onChange={(v) => updateBooking('vehicle.type', v)} />
              </p>
              <p><span className="text-gray-500 w-20 inline-block">Color:</span> 
                <EditableField value={booking.vehicle?.color} onChange={(v) => updateBooking('vehicle.color', v)} />
              </p>
              <p><span className="text-gray-500 w-20 inline-block">Seat:</span> 
                <EditableField value={booking.vehicle?.seat} onChange={(v) => updateBooking('vehicle.seat', v)} />
              </p>
            </div>
          </div>
        </div>

        <div className="border border-black p-4 mb-6 relative">
          <div className="text-xs uppercase tracking-widest font-bold bg-gray-100 px-3 py-1 -mx-4 -mt-4 mb-3">
            Booking Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm sm:pr-32">
            <div className="space-y-1">
              <p><span className="text-gray-500 w-16 sm:w-20 inline-block">Pickup:</span> 
                <EditableField value={booking.booking?.pickup} onChange={(v) => updateBooking('booking.pickup', v)} />
              </p>
              <p><span className="text-gray-500 w-16 sm:w-20 inline-block">Drop-off:</span> 
                <EditableField value={booking.booking?.dropoff} onChange={(v) => updateBooking('booking.dropoff', v)} />
              </p>
              <p><span className="text-gray-500 w-16 sm:w-20 inline-block">Location:</span> 
                <EditableField value={booking.booking?.location} onChange={(v) => updateBooking('booking.location', v)} />
              </p>
              <p><span className="text-gray-500 w-16 sm:w-20 inline-block">Purpose:</span> 
                <EditableField value={booking.booking?.purpose} onChange={(v) => updateBooking('booking.purpose', v)} />
              </p>
            </div>
            <div className="space-y-1">
              <p><span className="text-gray-500 w-20 sm:w-24 inline-block">Drive Type:</span> 
                <EditableField value={booking.booking?.driveType} onChange={(v) => updateBooking('booking.driveType', v)} />
              </p>
              <p><span className="text-gray-500 w-20 sm:w-24 inline-block">Rental Type:</span> 
                <EditableField value={booking.booking?.rentalType} onChange={(v) => updateBooking('booking.rentalType', v)} />
              </p>
            </div>
          </div>
          <div className="sm:absolute sm:right-4 sm:top-1/2 sm:-translate-y-1/2 text-center mt-4 sm:mt-0">
            <QRCodeSVG 
              value={`https://asselfdrive.com/bill/${booking.bookingRef || booking.invoiceNumber}`} 
              size={80} 
              level="M" 
              className="mx-auto"
            />
            <p className="text-[10px] text-gray-500 mt-1">SCAN TO VERIFY BOOKING</p>
          </div>
        </div>

        <div className="border border-black mb-6 overflow-x-auto">
          <table className="w-full text-xs sm:text-sm min-w-[500px]">
            <thead>
              <tr className="bg-gray-900 text-white">
                <th className="text-left p-1.5 sm:p-2 font-bold w-10 sm:w-16">S.N</th>
                <th className="text-left p-1.5 sm:p-2 font-bold">Description</th>
                <th className="text-left p-1.5 sm:p-2 font-bold w-16 sm:w-24">Qty</th>
                <th className="text-right p-1.5 sm:p-2 font-bold w-20 sm:w-28">Rate</th>
                <th className="text-right p-1.5 sm:p-2 font-bold w-20 sm:w-28">Amount</th>
                {editMode && <th className="w-8 sm:w-10"></th>}
              </tr>
            </thead>
            <tbody>
              {booking.lineItems?.map((item, idx) => (
                <tr key={idx} className="border-t border-gray-300">
                  <td className="p-1.5 sm:p-2">{idx + 1}</td>
                  <td className="p-1.5 sm:p-2">
                    {editMode ? (
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                        className="w-full border border-gray-400 px-1 rounded-none text-xs sm:text-sm"
                      />
                    ) : (
                      item.description
                    )}
                  </td>
                  <td className="p-1.5 sm:p-2">
                    {editMode ? (
                      <input
                        type="text"
                        value={item.qty}
                        onChange={(e) => updateLineItem(idx, 'qty', e.target.value)}
                        className="w-full border border-gray-400 px-1 rounded-none text-xs sm:text-sm"
                      />
                    ) : (
                      item.qty
                    )}
                  </td>
                  <td className="p-1.5 sm:p-2 text-right">
                    {editMode ? (
                      <input
                        type="number"
                        value={item.rate}
                        onChange={(e) => updateLineItem(idx, 'rate', Number(e.target.value))}
                        className="w-full border border-gray-400 px-1 rounded-none text-right text-xs sm:text-sm"
                      />
                    ) : (
                      formatRs(item.rate)
                    )}
                  </td>
                  <td className="p-1.5 sm:p-2 text-right font-medium">{formatRs(calculateAmount(item.qty, item.rate))}</td>
                  {editMode && (
                    <td className="p-1.5 sm:p-2">
                      <button onClick={() => removeLineItem(idx)} className="text-red-600 hover:text-red-800">
                        <Trash2 size={14} className="sm:w-4 sm:h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {editMode && (
            <button
              onClick={addLineItem}
              className="w-full py-2 border-t border-black bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium"
            >
              <Plus size={14} className="sm:w-4 sm:h-4" /> Add Line Item
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-0 mb-6">
          <div className="border border-black p-3 sm:p-4">
            <div className="text-xs uppercase tracking-widest font-bold bg-gray-100 px-3 py-1 -mx-3 sm:-mx-4 -mt-3 sm:-mt-4 mb-3">
              Payment
            </div>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-14 sm:w-16">Status:</span>
                {editMode ? (
                  <select
                    value={booking.payment?.status}
                    onChange={(e) => updateBooking('payment.status', e.target.value)}
                    className="border border-gray-400 px-2 py-1 rounded-none text-xs sm:text-sm"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partial">Partial</option>
                  </select>
                ) : (
                  <StatusBadge status={booking.payment?.status} />
                )}
              </div>
              <p><span className="text-gray-500 w-14 sm:w-16 inline-block">Method:</span> 
                <EditableField value={booking.payment?.method} onChange={(v) => updateBooking('payment.method', v)} />
              </p>
              <p><span className="text-gray-500 w-14 sm:w-16 inline-block">Paid:</span> 
                <EditableField 
                  type="number" 
                  value={booking.payment?.paid} 
                  onChange={(v) => updateBooking('payment.paid', Number(v))} 
                />
              </p>
              <p><span className="text-gray-500 w-14 sm:w-16 inline-block">Remarks:</span> 
                <EditableField value={booking.payment?.remarks} onChange={(v) => updateBooking('payment.remarks', v)} />
              </p>
            </div>
          </div>

          <div className="border border-black border-t-0 sm:border-t sm:border-l-0 p-3 sm:p-4">
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatRs(subtotal)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Discount</span>
                <span className="font-medium">
                  {editMode ? (
                    <input
                      type="number"
                      value={discount}
                      onChange={(e) => updateBooking('payment.discount', Number(e.target.value))}
                      className="w-20 sm:w-24 border border-gray-400 px-1 rounded-none text-right text-xs sm:text-sm"
                    />
                  ) : (
                    formatRs(discount)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-sm sm:text-base font-bold pt-2 border-t border-gray-300">
                <span>Grand Total</span>
                <span>{formatRs(grandTotal)}</span>
              </div>
              
              <div className="mt-3 pt-3 border-t border-dashed border-gray-400 space-y-1">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="text-gray-600">Amount Paid</span>
                  <span className="font-medium text-emerald-600">{formatRs(paidAmount)}</span>
                </div>
                {remaining > 0 && (
                  <div className="flex justify-between text-xs sm:text-sm font-bold text-red-600">
                    <span>Balance Due</span>
                    <span>{formatRs(remaining)}</span>
                  </div>
                )}
                {remaining === 0 && paidAmount > 0 && (
                  <div className="flex justify-between text-xs sm:text-sm font-bold text-emerald-600">
                    <span>Status</span>
                    <span>PAID IN FULL</span>
                  </div>
                )}
                {remaining === 0 && paidAmount === 0 && (
                  <div className="flex justify-between text-xs sm:text-sm font-bold text-amber-600">
                    <span>Status</span>
                    <span>BALANCE DUE: {formatRs(grandTotal)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="border border-black p-3 sm:p-4 mb-6 sm:mb-8">
          <div className="text-xs uppercase tracking-widest font-bold bg-gray-100 px-3 py-1 -mx-3 sm:-mx-4 -mt-3 sm:-mt-4 mb-3">
            Terms & Conditions
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[10px] sm:text-xs">
            {TERMS.map((term, idx) => (
              <p key={idx} className="leading-relaxed">{idx + 1}. {term}</p>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 mt-8 sm:mt-12 items-end">
          <div className="text-center pb-2">
            <div className="border-b border-black w-40 sm:w-48 mx-auto mb-2"></div>
            <p className="text-xs sm:text-sm font-medium">Received by (Customer)</p>
          </div>

          <div className="text-center pb-2">
            <div className="border-b border-black w-40 sm:w-48 mx-auto mb-2"></div>
            <p className="text-xs sm:text-sm font-medium">Authorized by ASSelf Drive</p>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;700&display=swap');
        
        @media print {
          @page { size: A4; margin: 10mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { background: white; }
        }
      `}</style>
    </div>
    </EditModeContext.Provider>
  );
}

export function InvoiceApp({ booking }: InvoiceProps) {
  return <Invoice booking={booking} />;
}

export { COMPANY, TERMS, formatRs, StatusBadge };
