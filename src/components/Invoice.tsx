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
        console.log('Fetching app_settings...');
        
        // First fetch from app_settings (always available)
        const { data: appSettings, error: fetchError } = await supabase
          .from('app_settings')
          .select('*');

        if (fetchError) {
          console.error('Error fetching app_settings:', fetchError);
        }

        console.log('app_settings data:', appSettings?.length, 'rows');

        if (appSettings && appSettings.length > 0) {
          const settingsMap: Record<string, string> = {};
          appSettings.forEach((s: any) => {
            settingsMap[s.key] = s.value;
          });

          console.log('Settings keys:', Object.keys(settingsMap));
          console.log('company_address:', settingsMap.company_address);
          console.log('company_website:', settingsMap.company_website);
          console.log('company_email:', settingsMap.company_email);
          console.log('company_phone:', settingsMap.company_phone);
          console.log('terms_conditions exists:', !!settingsMap.terms_conditions);

          // Always update company settings with database values (fallback to defaults if not set)
          setCompany({
            name: settingsMap.company_name || DEFAULT_COMPANY.name,
            tagline: settingsMap.company_tagline || DEFAULT_COMPANY.tagline,
            address: settingsMap.company_address || DEFAULT_COMPANY.address,
            website: settingsMap.company_website || DEFAULT_COMPANY.website,
            email: settingsMap.company_email || DEFAULT_COMPANY.email,
            phone: settingsMap.company_phone || DEFAULT_COMPANY.phone,
          });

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

        // Note: We only use app_settings table now (not company_settings)
        // app_settings is the single source of truth for all company info
        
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
  terms?: string[]; // Editable terms that persist with invoice
}

interface InvoiceProps {
  booking: InvoiceData;
  onSave?: (updatedBooking: InvoiceData) => void;
}

export default function Invoice({ booking: initialBooking, onSave }: InvoiceProps) {
  const [editMode, setEditMode] = useState(false);
  const [booking, setBooking] = useState<InvoiceData>(initialBooking);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [editableTerms, setEditableTerms] = useState<string[]>([]);
  const [termsInitialized, setTermsInitialized] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  
  // Fetch dynamic company settings
  const { company: COMPANY, terms: TERMS, loaded: settingsLoaded } = useCompanySettings();

  // Initialize editable terms from settings when loaded
  // Priority: 1) Terms from saved invoice data, 2) Terms from settings
  useEffect(() => {
    if (!termsInitialized) {
      // Check if we have previously saved terms in the invoice data
      if (initialBooking.terms && Array.isArray(initialBooking.terms) && initialBooking.terms.length > 0) {
        console.log('Using saved invoice terms:', initialBooking.terms.length, 'items');
        setEditableTerms(initialBooking.terms);
        setTermsInitialized(true);
      } else if (settingsLoaded) {
        // Fall back to settings terms
        console.log('Settings loaded, TERMS:', TERMS.length, 'items');
        console.log('First term:', TERMS[0]);
        setEditableTerms(TERMS);
        setTermsInitialized(true);
      }
    }
  }, [settingsLoaded, TERMS, termsInitialized, initialBooking.terms]);

  // Direct PDF download using html2canvas - works on all devices
  const handleDownloadPDF = async () => {
    if (!printRef.current || isGeneratingPDF) return;
    
    setIsGeneratingPDF(true);
    
    try {
      const element = printRef.current;
      
      // Store original styles
      const originalStyle = element.getAttribute('style') || '';
      
      // A4 aspect ratio: 210:297 = 0.707
      // At 96 DPI: 794px width, 1123px height
      const a4Width = 794;
      const a4Height = 1123;
      
      // Set exact A4 dimensions for consistent PDF
      element.style.width = `${a4Width}px`;
      element.style.maxWidth = `${a4Width}px`;
      element.style.minWidth = `${a4Width}px`;
      element.style.minHeight = `${a4Height}px`;
      element.style.height = `${a4Height}px`;
      element.style.overflow = 'hidden';
      
      // Wait for layout to settle
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Capture the invoice as canvas with high quality - exact A4 size
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: a4Width,
        height: a4Height,
        windowWidth: a4Width,
      });
      
      // Restore original styles
      element.setAttribute('style', originalStyle);
      
      // Create PDF with A4 dimensions (210 x 297 mm)
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      
      // A4 size: 210mm x 297mm
      const pdfWidth = 210;
      const pdfHeight = 297;
      
      // Add image to PDF - exact A4 fit
      const imgData = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      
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
      // Include edited terms in the saved invoice data
      const dataToSave = {
        ...booking,
        terms: editableTerms.filter(t => t.trim()), // Save only non-empty terms
      };
      console.log('Saving invoice with terms:', dataToSave.terms?.length, 'items');
      onSave(dataToSave);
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

      {/* Invoice container - A4 sized (210mm x 297mm = 794px x 1123px at 96 DPI) */}
      <div
        ref={printRef}
        className="mx-auto bg-white shadow-lg print:shadow-none print:max-w-none overflow-hidden print-invoice-container flex flex-col"
        style={{ 
          fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif', 
          colorScheme: 'light', 
          width: '794px',
          minHeight: '1123px',
          maxHeight: '1123px',
          padding: '20px 24px'
        }}
      >
        <div className="flex justify-between items-center text-[9px] text-gray-500 mb-2 border-b border-gray-200 pb-1 gap-2">
          <div className="flex gap-4">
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
            <p className="text-[8px] uppercase tracking-widest font-bold text-gray-500 mb-1">CAR RENTAL INVOICE</p>
            <h2 className="text-xl font-black text-gray-900">{booking.invoiceNumber}</h2>
            <div className="mt-1 text-[9px]">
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
            <div className="space-y-0.5 text-[10px]">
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
            <div className="space-y-0.5 text-[10px]">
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
            <div className="space-y-0.5">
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
            <div className="space-y-0.5">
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

        <div className="border border-black mb-3 overflow-hidden">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-gray-100 border-b border-black">
                <th className="text-left p-1.5 font-bold w-6">S.N</th>
                <th className="text-left p-1.5 font-bold">Description</th>
                <th className="text-center p-1.5 font-bold w-16">Qty</th>
                <th className="text-right p-1.5 font-bold w-20">Rate</th>
                <th className="text-right p-1.5 font-bold w-20">Amount</th>
                {editMode && <th className="w-6"></th>}
              </tr>
            </thead>
            <tbody>
              {booking.lineItems?.map((item, idx) => (
                <tr key={idx} className="border-t border-gray-300">
                  <td className="p-1.5">{idx + 1}</td>
                  <td className="p-1.5 break-words">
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
                  <td className="p-1.5 text-center">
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
                  <td className="p-1.5 text-right">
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
                  <td className="p-1.5 text-right font-medium">{formatRs(calculateAmount(item.qty, item.rate))}</td>
                  {editMode && (
                    <td className="p-1.5">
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
              className="w-full py-1.5 border-t border-black bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-1 text-[10px] font-medium"
            >
              <Plus size={12} /> Add Line Item
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div className="border border-black p-2">
            <div className="text-[9px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-0.5 -mx-2 -mt-2 mb-1">
              Payment
            </div>
            <div className="space-y-0.5 text-[10px]">
              <div className="flex items-center gap-2">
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

          <div className="p-2">
            <div className="space-y-0.5 text-[10px]">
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
              <div className="flex justify-between text-[11px] font-bold pt-1 border-t border-gray-300">
                <span>Grand Total</span>
                <span>{formatRs(grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border border-black p-3">
          <div className="text-[10px] uppercase tracking-widest font-bold bg-gray-100 px-2 py-1 -mx-3 -mt-3 mb-3">
            Terms & Conditions
          </div>
          {editMode ? (
            <div>
              <textarea
                value={editableTerms.join('\n')}
                onChange={(e) => {
                  const text = e.target.value;
                  const lines = text.split('\n')
                    .map(line => line.replace(/^\d+\.\s*/, '').trim())
                    .filter(line => line.length > 0 || text.endsWith('\n'));
                  setEditableTerms(lines.length > 0 ? lines : []);
                }}
                placeholder="Paste or type your terms here. Each line becomes a numbered point..."
                className="w-full h-40 border border-gray-400 p-2 text-[12px] leading-relaxed rounded-none resize-none"
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Each line = 1 term. Numbers are added automatically. • {editableTerms.filter(t => t.trim()).length} terms
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-[11px] leading-normal">
              {(editableTerms.length > 0 ? editableTerms : TERMS).filter(t => t.trim()).map((term, idx) => (
                <p key={idx} className="text-gray-800"><span className="font-bold text-black">{idx + 1}.</span> {term}</p>
              ))}
            </div>
          )}
        </div>

        {/* Signature section */}
        <div className="grid grid-cols-2 gap-12 pt-6 mt-4 border-t-2 border-gray-400">
          <div className="text-center">
            <div className="h-14"></div>
            <div className="border-b-2 border-black w-48 mx-auto mb-2"></div>
            <p className="text-[11px] font-bold">Received by (Customer)</p>
          </div>

          <div className="text-center">
            <div className="h-14"></div>
            <div className="border-b-2 border-black w-48 mx-auto mb-2"></div>
            <p className="text-[11px] font-bold">Authorized by {COMPANY.name}</p>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        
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
          
          .print-invoice-container {
            min-height: auto !important;
            height: auto !important;
          }
        }
      `}</style>
    </div>
    </EditModeContext.Provider>
  );
}

export function InvoiceApp({ booking }: InvoiceProps) {
  return <Invoice booking={booking} />;
}

export { DEFAULT_COMPANY as COMPANY, DEFAULT_TERMS as TERMS, formatRs, StatusBadge };
