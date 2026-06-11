'use client';

import { useState, useRef, createContext, useContext, useEffect } from 'react';
import { KeyRound, Edit2, Download, X, Plus, Trash2, Loader2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { supabase } from '@/lib/supabase';

// Default company settings (used as fallback)
const DEFAULT_COMPANY = {
  name: 'A.S. MOBILITY PVT. LTD.',
  tagline: 'DRIVE | RENT | TRUST',
  address: 'Banasthali, Kathmandu, Nepal',
  website: 'www.asselfdrive.com',
  email: 'info@asselfdrive.com',
  phone: '+977 970-452-0781',
};

const DEFAULT_TERMS = [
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

// Hook to fetch company settings dynamically
function useCompanySettings() {
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        // First fetch from app_settings (always available)
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('*');

        if (appSettings && appSettings.length > 0) {
          const settingsMap: Record<string, string> = {};
          appSettings.forEach((s: any) => {
            settingsMap[s.key] = s.value;
          });

          // Only update if we have actual values
          if (settingsMap.company_name || settingsMap.company_phone || settingsMap.company_email) {
            setCompany({
              name: settingsMap.company_name || DEFAULT_COMPANY.name,
              tagline: settingsMap.company_tagline || DEFAULT_COMPANY.tagline,
              address: settingsMap.company_address || DEFAULT_COMPANY.address,
              website: settingsMap.company_website || DEFAULT_COMPANY.website,
              email: settingsMap.company_email || DEFAULT_COMPANY.email,
              phone: settingsMap.company_phone || DEFAULT_COMPANY.phone,
            });
          }

          if (settingsMap.terms_conditions) {
            try {
              const parsed = JSON.parse(settingsMap.terms_conditions);
              if (Array.isArray(parsed) && parsed.length > 0) setTerms(parsed);
            } catch {
              // If JSON parse fails, try to parse as plain text (line-separated)
              const lines = settingsMap.terms_conditions
                .split('\n')
                .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
                .filter((line: string) => line.length > 0);
              if (lines.length > 0) setTerms(lines);
            }
          }
          
          // Also check old key name
          if (settingsMap.terms_and_conditions && !settingsMap.terms_conditions) {
            try {
              const parsed = JSON.parse(settingsMap.terms_and_conditions);
              if (Array.isArray(parsed) && parsed.length > 0) setTerms(parsed);
            } catch {
              const lines = settingsMap.terms_and_conditions
                .split('\n')
                .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
                .filter((line: string) => line.length > 0);
              if (lines.length > 0) setTerms(lines);
            }
          }
        }

        // Also try company_settings table (may not exist)
        try {
          const { data, error } = await supabase
            .from('company_settings')
            .select('*')
            .single();

          if (!error && data) {
            setCompany({
              name: data.company_name || DEFAULT_COMPANY.name,
              tagline: data.tagline || DEFAULT_COMPANY.tagline,
              address: data.address || DEFAULT_COMPANY.address,
              website: data.website || DEFAULT_COMPANY.website,
              email: data.email || DEFAULT_COMPANY.email,
              phone: data.phone || DEFAULT_COMPANY.phone,
            });
            if (data.terms_conditions && Array.isArray(data.terms_conditions)) {
              setTerms(data.terms_conditions);
            }
          }
        } catch {
          // company_settings table doesn't exist, use app_settings
        }
      } catch (err) {
        console.log('Using default settings');
      } finally {
        setLoaded(true);
      }
    };

    fetchSettings();
  }, []);

  return { company, terms, loaded };
}

// Edit mode is shared via context so EditableField can live at module scope.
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

// Logo component with fallback for Invoice
function InvoiceLogo({ className = "" }: { className?: string }) {
  const [hasError, setHasError] = useState(false);
  
  if (hasError) {
    // Fallback to styled div when logo is not found
    return (
      <div className={`${className} bg-[#1f7668] rounded-full flex items-center justify-center`}>
        <KeyRound className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
      </div>
    );
  }
  
  return (
    <img 
      src="/assets/images/ASMOBILITY.jpeg" 
      alt="A.S. Mobility" 
      className={`${className} object-cover rounded-full border border-gray-200`}
      onError={() => setHasError(true)}
    />
  );
}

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
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  
  // Fetch dynamic company settings
  const { company: COMPANY, terms: TERMS, loaded: settingsLoaded } = useCompanySettings();

  // Direct PDF download using html2canvas - works on all devices
  const handleDownloadPDF = async () => {
    if (!printRef.current || isGeneratingPDF) return;
    
    setIsGeneratingPDF(true);
    
    try {
      const element = printRef.current;
      
      // Store original classes and styles
      const originalClassName = element.className;
      const originalStyle = element.getAttribute('style') || '';
      
      // Add PDF-specific class for fixed layout
      element.classList.add('pdf-capture-mode');
      element.style.width = '794px';
      element.style.maxWidth = '794px';
      element.style.minWidth = '794px';
      
      // Force all responsive elements to use desktop layout
      const responsiveElements = element.querySelectorAll('[class*="sm:"]');
      const originalClasses: { el: Element; classes: string }[] = [];
      
      responsiveElements.forEach((el) => {
        originalClasses.push({ el, classes: el.className });
        // Convert sm: classes to base classes
        const newClasses = el.className
          .split(' ')
          .map(cls => {
            if (cls.startsWith('sm:')) {
              return cls.replace('sm:', '');
            }
            // Remove mobile-only hiding
            if (cls === 'hidden') return '';
            return cls;
          })
          .filter(Boolean)
          .join(' ');
        el.className = newClasses;
      });
      
      // Wait for layout to settle
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Capture the invoice as canvas with high quality
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: 794,
        windowWidth: 794,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.querySelector('.print-invoice-container');
          if (clonedElement) {
            (clonedElement as HTMLElement).style.width = '794px';
            (clonedElement as HTMLElement).style.maxWidth = '794px';
          }
        }
      });
      
      // Restore original classes
      originalClasses.forEach(({ el, classes }) => {
        el.className = classes;
      });
      element.className = originalClassName;
      element.setAttribute('style', originalStyle);
      
      // Create PDF with A4 dimensions
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      // Calculate image dimensions to fit A4
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;
      
      // Add image to PDF
      const imgData = canvas.toDataURL('image/png', 1.0);
      
      if (imgHeight <= pdfHeight) {
        // Fits on one page
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      } else {
        // Scale to fit on one page
        const scaleFactor = pdfHeight / imgHeight;
        const scaledWidth = imgWidth * scaleFactor;
        const scaledHeight = pdfHeight;
        const xOffset = (pdfWidth - scaledWidth) / 2;
        pdf.addImage(imgData, 'PNG', xOffset, 0, scaledWidth, scaledHeight);
      }
      
      // Download PDF
      pdf.save(`Invoice-${booking.invoiceNumber}.pdf`);
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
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
          disabled={isGeneratingPDF}
          className={`flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 font-bold text-xs sm:text-sm rounded-none disabled:opacity-50 ${
            editMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-800 border border-gray-300 dark:bg-gray-700 dark:text-white dark:border-gray-600'
          }`}
        >
          {editMode ? <X size={14} /> : <Edit2 size={14} />}
          {editMode ? 'Done' : 'Edit Invoice'}
        </button>
        <button
          onClick={handleDownloadPDF}
          disabled={isGeneratingPDF}
          className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-[#1f7668] text-white font-bold text-xs sm:text-sm rounded-none hover:bg-[#185f54] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isGeneratingPDF ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Download size={14} />
              Download PDF
            </>
          )}
        </button>
      </div>

      {/* Invoice container - always white background for print-ready look */}
      <div
        ref={printRef}
        className="max-w-[794px] mx-auto bg-white p-3 sm:p-4 shadow-lg print:shadow-none print:p-3 print:max-w-none overflow-x-auto print-invoice-container"
        style={{ fontFamily: '"DM Mono", monospace', colorScheme: 'light' }}
      >
        <div className="flex justify-between items-center text-[9px] text-gray-500 mb-2 border-b border-gray-200 pb-1 gap-2">
          <div className="flex gap-3">
            <span>{COMPANY.website}</span>
            <span>{COMPANY.email}</span>
            <span>{COMPANY.phone}</span>
          </div>
        </div>

        <div className="flex justify-between items-start mb-3 gap-2">
          <div className="flex items-start gap-2">
            <InvoiceLogo className="w-12 h-12" />
            <div>
              <h1 className="text-lg font-black uppercase tracking-tight text-gray-900">{COMPANY.name}</h1>
              <p className="text-[9px] font-semibold text-[#1f7668] tracking-wider">{COMPANY.tagline}</p>
              <p className="text-[10px] text-gray-600">{COMPANY.address}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[8px] uppercase tracking-widest font-bold text-gray-500 mb-0.5">CAR RENTAL INVOICE</p>
            <h2 className="text-xl font-black text-gray-900">{booking.invoiceNumber}</h2>
            <div className="mt-0.5 text-[9px]">
              <p><span className="text-gray-500">Booking Ref:</span> <span className="font-semibold">{booking.bookingRef}</span></p>
              <p><span className="text-gray-500">Issue Date:</span> <span className="font-semibold">{booking.issueDate}</span></p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-0 mb-3">
          <div className="border border-black p-2">
            <div className="text-[9px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
              Customer
            </div>
            <div className="space-y-0 text-[10px]">
              <p><span className="text-gray-500 w-12 inline-block">Name:</span> 
                <EditableField value={booking.customer?.name} onChange={(v) => updateBooking('customer.name', v)} />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">Contact:</span> 
                <EditableField value={booking.customer?.contact} onChange={(v) => updateBooking('customer.contact', v)} />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">Address:</span> 
                <EditableField value={booking.customer?.address} onChange={(v) => updateBooking('customer.address', v)} />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">DOB:</span> 
                <EditableField value={booking.customer?.dob} onChange={(v) => updateBooking('customer.dob', v)} />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">License:</span> 
                <EditableField value={booking.customer?.license} onChange={(v) => updateBooking('customer.license', v)} />
              </p>
            </div>
          </div>

          <div className="border border-black border-l-0 p-2">
            <div className="text-[9px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
              Vehicle Details
            </div>
            <div className="space-y-0 text-[10px]">
              <p><span className="text-gray-500 w-14 inline-block">Vehicle:</span> 
                <EditableField value={booking.vehicle?.name} onChange={(v) => updateBooking('vehicle.name', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Plate No.:</span> 
                <EditableField value={booking.vehicle?.plateNo} onChange={(v) => updateBooking('vehicle.plateNo', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Type:</span> 
                <EditableField value={booking.vehicle?.type} onChange={(v) => updateBooking('vehicle.type', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Color:</span> 
                <EditableField value={booking.vehicle?.color} onChange={(v) => updateBooking('vehicle.color', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Seat:</span> 
                <EditableField value={booking.vehicle?.seat} onChange={(v) => updateBooking('vehicle.seat', v)} />
              </p>
            </div>
          </div>
        </div>

        <div className="border border-black p-2 mb-3 relative">
          <div className="text-[9px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
            Booking Details
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] pr-20">
            <div className="space-y-0">
              <p><span className="text-gray-500 w-14 inline-block">Pickup:</span> 
                <EditableField value={booking.booking?.pickup} onChange={(v) => updateBooking('booking.pickup', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Drop-off:</span> 
                <EditableField value={booking.booking?.dropoff} onChange={(v) => updateBooking('booking.dropoff', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Location:</span> 
                <EditableField value={booking.booking?.location} onChange={(v) => updateBooking('booking.location', v)} />
              </p>
              <p><span className="text-gray-500 w-14 inline-block">Purpose:</span> 
                <EditableField value={booking.booking?.purpose} onChange={(v) => updateBooking('booking.purpose', v)} />
              </p>
            </div>
            <div className="space-y-0">
              <p><span className="text-gray-500 w-18 inline-block">Drive Type:</span> 
                <EditableField value={booking.booking?.driveType} onChange={(v) => updateBooking('booking.driveType', v)} />
              </p>
              <p><span className="text-gray-500 w-18 inline-block">Rental Type:</span> 
                <EditableField value={booking.booking?.rentalType} onChange={(v) => updateBooking('booking.rentalType', v)} />
              </p>
            </div>
          </div>
          <div className="absolute right-2 top-1/2 -translate-y-1/2 text-center">
            <QRCodeSVG 
              value={`https://asselfdrive.com/bill/${booking.bookingRef || booking.invoiceNumber}`} 
              size={50} 
              level="M" 
              className="mx-auto"
            />
            <p className="text-[7px] text-gray-500 mt-0.5">SCAN TO VERIFY</p>
          </div>
        </div>

        <div className="border border-black mb-3 overflow-x-auto">
          <table className="w-full text-[10px] min-w-[400px]">
            <thead>
              <tr className="bg-gray-900 text-white">
                <th className="text-left p-1 font-bold w-6">S.N</th>
                <th className="text-left p-1 font-bold">Description</th>
                <th className="text-center p-1 font-bold w-16">Qty</th>
                <th className="text-right p-1 font-bold w-20">Rate</th>
                <th className="text-right p-1 font-bold w-20">Amount</th>
                {editMode && <th className="w-6"></th>}
              </tr>
            </thead>
            <tbody>
              {booking.lineItems?.map((item, idx) => (
                <tr key={idx} className="border-t border-gray-300">
                  <td className="p-1">{idx + 1}</td>
                  <td className="p-1 break-words">
                    {editMode ? (
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                        className="w-full border border-gray-400 px-1 rounded-none text-[10px]"
                      />
                    ) : (
                      item.description
                    )}
                  </td>
                  <td className="p-1 text-center">
                    {editMode ? (
                      <input
                        type="text"
                        value={item.qty}
                        onChange={(e) => updateLineItem(idx, 'qty', e.target.value)}
                        className="w-full border border-gray-400 px-1 rounded-none text-[10px] text-center"
                      />
                    ) : (
                      item.qty
                    )}
                  </td>
                  <td className="p-1 text-right">
                    {editMode ? (
                      <input
                        type="number"
                        value={item.rate}
                        onChange={(e) => updateLineItem(idx, 'rate', Number(e.target.value))}
                        className="w-full border border-gray-400 px-1 rounded-none text-right text-[10px]"
                      />
                    ) : (
                      formatRs(item.rate)
                    )}
                  </td>
                  <td className="p-1 text-right font-medium">{formatRs(calculateAmount(item.qty, item.rate))}</td>
                  {editMode && (
                    <td className="p-1">
                      <button onClick={() => removeLineItem(idx)} className="text-red-600 hover:text-red-800">
                        <Trash2 size={12} />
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
              className="w-full py-1 border-t border-black bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-1 text-[10px] font-medium"
            >
              <Plus size={12} /> Add Line Item
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-0 mb-3">
          <div className="border border-black p-2">
            <div className="text-[9px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
              Payment
            </div>
            <div className="space-y-0 text-[10px]">
              <div className="flex items-center gap-1">
                <span className="text-gray-500 w-12">Status:</span>
                {editMode ? (
                  <select
                    value={booking.payment?.status}
                    onChange={(e) => updateBooking('payment.status', e.target.value)}
                    className="border border-gray-400 px-1 py-0.5 rounded-none text-[9px]"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Unpaid">Unpaid</option>
                    <option value="Partial">Partial</option>
                  </select>
                ) : (
                  <StatusBadge status={booking.payment?.status} />
                )}
              </div>
              <p><span className="text-gray-500 w-12 inline-block">Method:</span> 
                <EditableField value={booking.payment?.method} onChange={(v) => updateBooking('payment.method', v)} />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">Paid:</span> 
                <EditableField 
                  type="number" 
                  value={booking.payment?.paid} 
                  onChange={(v) => updateBooking('payment.paid', Number(v))} 
                />
              </p>
              <p><span className="text-gray-500 w-12 inline-block">Remarks:</span> 
                <EditableField value={booking.payment?.remarks} onChange={(v) => updateBooking('payment.remarks', v)} />
              </p>
            </div>
          </div>

          <div className="border border-black border-l-0 p-2">
            <div className="space-y-0 text-[10px]">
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
                      className="w-16 border border-gray-400 px-1 rounded-none text-right text-[9px]"
                    />
                  ) : (
                    formatRs(discount)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[10px] font-bold pt-0.5 border-t border-gray-300">
                <span>Grand Total</span>
                <span>{formatRs(grandTotal)}</span>
              </div>
              
              <div className="mt-1 pt-1 border-t border-dashed border-gray-400 space-y-0">
                <div className="flex justify-between text-[10px]">
                  <span className="text-gray-600">Amount Paid</span>
                  <span className="font-medium text-emerald-600">{formatRs(paidAmount)}</span>
                </div>
                {remaining > 0 && (
                  <div className="flex justify-between text-[10px] font-bold text-red-600">
                    <span>Balance Due</span>
                    <span>{formatRs(remaining)}</span>
                  </div>
                )}
                {remaining === 0 && paidAmount > 0 && (
                  <div className="flex justify-between text-[10px] font-bold text-emerald-600">
                    <span>Status</span>
                    <span>PAID IN FULL</span>
                  </div>
                )}
                {remaining === 0 && paidAmount === 0 && (
                  <div className="flex justify-between text-[10px] font-bold text-amber-600">
                    <span>Status</span>
                    <span>BALANCE DUE: {formatRs(grandTotal)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="border border-black p-2 mb-3">
          <div className="text-[8px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
            Terms & Conditions
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0 text-[8px] leading-tight">
            {TERMS.map((term, idx) => (
              <p key={idx}>{idx + 1}. {term}</p>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4 items-end">
          <div className="text-center pb-1">
            <div className="border-b-2 border-black w-36 mx-auto mb-1"></div>
            <p className="text-[10px] font-semibold">Received by (Customer)</p>
          </div>

          <div className="text-center pb-1">
            <div className="border-b-2 border-black w-36 mx-auto mb-1"></div>
            <p className="text-[10px] font-semibold">Authorized by {COMPANY.name.split(' ')[0]} {COMPANY.name.split(' ')[1]} Mobility</p>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;700&display=swap');
        
        /* PDF Capture Mode - force desktop layout */
        .pdf-capture-mode {
          width: 794px !important;
          max-width: 794px !important;
          min-width: 794px !important;
        }
        
        .pdf-capture-mode .grid-cols-1 {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
        }
        
        .pdf-capture-mode .flex-col {
          flex-direction: row !important;
        }
        
        .pdf-capture-mode .hidden {
          display: inline !important;
        }
        
        .pdf-capture-mode .border-l-0 {
          border-left-width: 0 !important;
        }
        
        .pdf-capture-mode .border-t-0 {
          border-top-width: 1px !important;
          border-left-width: 0 !important;
        }
        
        @media print {
          @page { 
            size: A4; 
            margin: 8mm 10mm;
          }
          * { 
            -webkit-print-color-adjust: exact !important; 
            print-color-adjust: exact !important; 
          }
          html, body { 
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          
          /* Hide browser header/footer completely */
          @page {
            margin-top: 0mm;
            margin-bottom: 0mm;
          }
          
          /* Ensure the invoice takes full A4 height */
          .print-invoice-container {
            min-height: 277mm;
            max-height: 277mm;
            overflow: hidden;
            display: flex;
            flex-direction: column;
          }
        }
        
        /* This is a hint to the browser - actual header/footer removal requires browser settings */
        /* User should: Print > More settings > Uncheck "Headers and footers" */
      `}</style>
    </div>
    </EditModeContext.Provider>
  );
}

export function InvoiceApp({ booking }: InvoiceProps) {
  return <Invoice booking={booking} />;
}

export { DEFAULT_COMPANY as COMPANY, DEFAULT_TERMS as TERMS, formatRs, StatusBadge };
