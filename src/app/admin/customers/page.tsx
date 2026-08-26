'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';

const panel = 'rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const heading = 'text-[20px] font-extrabold tracking-[-0.02em]';
const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100';

const shortId = (id: string) => { const s = String(id || ''); return s.length <= 12 ? s : `${s.slice(0, 8)}...${s.slice(-4)}`; };
const initials = (name: string) => String(name || '').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || 'CU';
const fmtDt = (v: string) => v ? new Date(v).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '';
const verifyMeta = (s: string, isGuest = false) => {
  if (isGuest) return { key: 'guest', label: 'Guest Customer', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300' };
  const n = String(s || '').toLowerCase();
  if (n === 'approved' || n === 'verified') return { key: 'approved', label: 'Approved', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' };
  if (n === 'pending') return { key: 'pending', label: 'Pending Review', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' };
  if (n === 'rejected') return { key: 'rejected', label: 'Rejected', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' };
  return { key: 'not_submitted', label: 'Pending', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' };
};
const kycProgress = (key: string) => ({ approved: 100, pending: 60, rejected: 25 }[key] || 10);
const locText = (c: any) => [c.city, c.country].filter(Boolean).join(', ') || c.address || 'Location not provided';

/** Auto-crop document image — removes extra white/empty space around the document edges for a clean scanned look */
const cropDocumentImage = (file: File): Promise<File> => {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { data, width, height } = imageData;
      const threshold = 235;
      let top = height, bottom = 0, left = width, right = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a > 20 && (r < threshold || g < threshold || b < threshold)) {
            if (y < top) top = y;
            if (y > bottom) bottom = y;
            if (x < left) left = x;
            if (x > right) right = x;
          }
        }
      }
      const pad = Math.max(6, Math.min(img.width, img.height) * 0.015);
      top = Math.max(0, Math.floor(top - pad));
      bottom = Math.min(height - 1, Math.ceil(bottom + pad));
      left = Math.max(0, Math.floor(left - pad));
      right = Math.min(width - 1, Math.ceil(right + pad));
      if (bottom <= top || right <= left || (right - left) < 50 || (bottom - top) < 50) {
        URL.revokeObjectURL(url); resolve(file); return;
      }
      const cW = right - left, cH = bottom - top;
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = cW;
      cropCanvas.height = cH;
      cropCanvas.getContext('2d')!.drawImage(img, left, top, cW, cH, 0, 0, cW, cH);
      cropCanvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        if (blob) resolve(new File([blob], file.name, { type: file.type || 'image/jpeg' }));
        else resolve(file);
      }, file.type || 'image/jpeg', 0.92);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
};

export default function AdminCustomers() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [updating, setUpdating] = useState(false);
  const [statusTab, setStatusTab] = useState('all');

  // Add/Edit modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  // Lightbox state for document preview
  const [lightbox, setLightbox] = useState<{ url: string; label: string; isPdf: boolean } | null>(null);
  const openLightbox = (url: string, label: string) => {
    const isPdf = url.toLowerCase().includes('.pdf') || url.toLowerCase().includes('application/pdf');
    setLightbox({ url, label, isPdf });
  };
  const closeLightbox = () => setLightbox(null);

  // Toast notifications
  const toast = useToast();

  // Mobile detection for camera/browse options
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // File input refs (browse files)
  const licenseFrontRef = useRef<HTMLInputElement>(null);
  const citizenshipFrontRef = useRef<HTMLInputElement>(null);
  const citizenshipBackRef = useRef<HTMLInputElement>(null);
  const agreementRef = useRef<HTMLInputElement>(null);
  // Camera refs (mobile capture)
  const licenseFrontCamRef = useRef<HTMLInputElement>(null);
  const citizenshipFrontCamRef = useRef<HTMLInputElement>(null);
  const citizenshipBackCamRef = useRef<HTMLInputElement>(null);

  const fetch_ = async () => {
    setLoading(true);
    
    const { data: profiles, error: profilesError } = await supabase
      .from('user_profiles')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (profilesError) console.error('Profiles fetch error:', profilesError.message);
    
    const { data: guestBookings, error: bookingsError } = await supabase
      .from('bookings')
      .select('customer_name, customer_email, customer_phone, created_at, id')
      .is('user_id', null)
      .order('created_at', { ascending: false });
    
    if (bookingsError) console.error('Bookings fetch error:', bookingsError.message);
    
    const guestCustomers = (guestBookings || []).map((booking: any) => ({
      id: `guest-${booking.id}`,
      full_name: booking.customer_name,
      email: booking.customer_email,
      phone: booking.customer_phone,
      created_at: booking.created_at,
      is_guest: true,
      verification_status: 'guest',
      trips: 1,
    }));
    
    const allCustomers = [
      ...(profiles || []).map((p: any) => ({ ...p, is_guest: false })),
      ...guestCustomers
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    
    setCustomers(allCustomers);
    setLoading(false);
  };
  useEffect(() => { fetch_(); }, []);

  const handleVerification = async (userId: string, status: string) => {
    setUpdating(true);
    const { error } = await supabase.from('user_profiles').update({
      verification_status: status,
      verification_reviewed_at: new Date().toISOString(),
      verification_notes: status === 'rejected' ? 'Rejected by admin review. Customer should correct and resubmit verification details.' : 'Approved by admin review.',
    }).eq('id', userId);
    if (error) { toast.error('Verification update failed: ' + error.message); }
    else { toast.success(`Customer ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'set to pending'} successfully`); }
    await fetch_();
    if (detail?.id === userId) setDetail((prev: any) => prev ? { ...prev, verification_status: status } : null);
    setUpdating(false);
  };

  const uploadDocumentImage = async (file: File, customerId: string, docType: string): Promise<string | null> => {
    setUploadingDoc(docType);
    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${customerId}/${docType}-${Date.now()}.${fileExt}`;
      const { error } = await supabase.storage.from('customer-documents').upload(fileName, file, { upsert: true });
      if (error) { toast.error('Upload failed: ' + error.message); return null; }
      const { data: urlData } = supabase.storage.from('customer-documents').getPublicUrl(fileName);
      return urlData?.publicUrl || null;
    } catch (err) { console.error('Document upload failed:', err); toast.error('Document upload failed. Please try again.'); return null; } finally { setUploadingDoc(null); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, fieldName: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so the same file can be re-selected for replacement
    e.target.value = '';
    
    const validImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    const validPdfTypes = ['application/pdf'];
    
    if (!validImageTypes.includes(file.type) && !validPdfTypes.includes(file.type)) {
      toast.error('Please upload a valid image file (JPG, PNG, or WebP) or PDF'); 
      return;
    }
    
    const maxSize = file.type === 'application/pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxSize) { 
      toast.error(`File size must be less than ${file.type === 'application/pdf' ? '10MB' : '5MB'}`); 
      return; 
    }
    
    setUploadingDoc(fieldName);
    try {
      const customerId = formData.id || `new-${Date.now()}`;
      let url: string | null = null;
      
      if (file.type === 'application/pdf') {
        // Upload PDF directly without cropping
        const timestamp = Date.now().toString(36);
        const fileName = `${customerId.substring(0, 8)}_${fieldName.substring(0, 10)}_${timestamp}.pdf`;
        // Upload as Blob to preserve file properties
        const blob = new Blob([file], { type: 'application/pdf' });
        const { error } = await supabase.storage.from('customer-documents').upload(fileName, blob, { upsert: true });
        if (error) { toast.error('Upload failed: ' + error.message); return; }
        const { data: urlData } = supabase.storage.from('customer-documents').getPublicUrl(fileName);
        url = urlData?.publicUrl || null;
      } else {
        // Auto-crop document image to remove extra whitespace and edges
        const croppedFile = await cropDocumentImage(file);
        url = await uploadDocumentImage(croppedFile, customerId, fieldName);
      }
      
      if (url) {
        setFormData((prev: any) => ({ ...prev, [fieldName]: url }));
        toast.success('Document uploaded successfully');
      }
    } catch (err) { 
      console.error('Document upload failed:', err); 
      toast.error('Document upload failed. Please try again.'); 
    } finally { 
      setUploadingDoc(null); 
    }
  };

  const handleAgreementUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const acceptedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!acceptedTypes.includes(file.type)) { toast.error('Please upload a PDF, JPG, PNG, or WebP file'); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error('File size must be less than 10MB'); return; }
    
    setUploadingDoc('agreement');
    try {
      const customerId = formData.id || `new-${Date.now()}`;
      const timestamp = Date.now().toString(36);
      const extension = file.name.split('.').pop()?.toLowerCase() || (file.type === 'application/pdf' ? 'pdf' : 'jpg');
      const fileName = `${customerId.substring(0, 8)}_agreement_${timestamp}.${extension}`;
      const { error } = await supabase.storage.from('customer-documents').upload(fileName, file, { contentType: file.type, upsert: true });
      if (error) { toast.error('Upload failed: ' + error.message); return; }
      const { data: urlData } = supabase.storage.from('customer-documents').getPublicUrl(fileName);
      const url = urlData?.publicUrl || null;
      if (url) {
        setFormData((prev: any) => ({ ...prev, agreement_url: url }));
        toast.success('Agreement uploaded successfully');
      }
    } catch (err) { console.error('Agreement upload failed:', err); toast.error('Agreement upload failed. Please try again.'); } finally { setUploadingDoc(null); }
  };

  const openAddModal = () => {
    setFormData({ full_name: '', email: '', phone: '', gender: '', date_of_birth: '', address: '', city: '', country: 'Nepal', document_type: '', document_number: '', license_number: '', license_expiry: '', citizenship_number: '', license_front_url: '', citizenship_front_url: '', citizenship_back_url: '', agreement_url: '', verification_status: 'pending' });
    setShowAddModal(true);
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name?.trim()) { toast.warning('Full name is required'); return; }
    setSaving(true);
    try {
      // Generate a UUID for the new user profile (id is required but won't be used for auth)
      const newUserId = crypto.randomUUID();
      
      const { error } = await supabase.from('user_profiles').insert({
        id: newUserId, // Explicitly provide UUID for id column
        full_name: formData.full_name.trim(), 
        email: formData.email?.trim() || null, 
        phone: formData.phone?.trim() || null,
        gender: formData.gender?.trim() || null, 
        date_of_birth: formData.date_of_birth || null, 
        address: formData.address?.trim() || null,
        city: formData.city?.trim() || null, 
        country: formData.country?.trim() || null, 
        document_type: formData.document_type?.trim() || null, // Convert empty string to null
        document_number: formData.document_number?.trim() || null, 
        license_number: formData.license_number?.trim() || null,
        license_expiry: formData.license_expiry || null, 
        citizenship_number: formData.citizenship_number?.trim() || null,
        license_front_url: formData.license_front_url || null,
        citizenship_front_url: formData.citizenship_front_url || null, 
        citizenship_back_url: formData.citizenship_back_url || null,
        document_front_url: formData.license_front_url || null,
        agreement_url: formData.agreement_url || null,
        verification_status: formData.verification_status || 'pending', 
        role: 'customer',
      }).select().single();
      if (error) throw error;
      setShowAddModal(false);
      await fetch_();
      toast.success('Customer added successfully!');
    } catch (err: any) { toast.error('Failed to add customer: ' + err.message); } finally { setSaving(false); }
  };

  const openEditModal = (customer: any) => {
    setFormData({
      id: customer.id, 
      is_guest: customer.is_guest || false,
      guest_booking_id: customer.is_guest ? customer.id.replace('guest-', '') : null,
      full_name: customer.full_name || '', email: customer.email || '', phone: customer.phone || '',
      gender: customer.gender || '', date_of_birth: customer.date_of_birth || '', address: customer.address || '',
      city: customer.city || '', country: customer.country || 'Nepal', document_type: customer.document_type || '',
      document_number: customer.document_number || '', license_number: customer.license_number || '',
      license_expiry: customer.license_expiry || '', citizenship_number: customer.citizenship_number || '',
      license_front_url: customer.license_front_url || customer.document_front_url || '',
      citizenship_front_url: customer.citizenship_front_url || '', citizenship_back_url: customer.citizenship_back_url || '',
      agreement_url: customer.agreement_url || '',
      verification_status: customer.verification_status === 'guest' ? 'pending' : (customer.verification_status || 'pending'),
    });
    setShowEditModal(true);
  };

  const handleEditCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name?.trim()) { toast.warning('Full name is required'); return; }
    setSaving(true);
    try {
      const profileData = {
        full_name: formData.full_name.trim(), 
        email: formData.email?.trim() || null, 
        phone: formData.phone?.trim() || null,
        gender: formData.gender?.trim() || null, 
        date_of_birth: formData.date_of_birth || null, 
        address: formData.address?.trim() || null,
        city: formData.city?.trim() || null, 
        country: formData.country?.trim() || null, 
        document_type: formData.document_type?.trim() || null, // Convert empty string to null
        document_number: formData.document_number?.trim() || null, 
        license_number: formData.license_number?.trim() || null,
        license_expiry: formData.license_expiry || null, 
        citizenship_number: formData.citizenship_number?.trim() || null,
        license_front_url: formData.license_front_url || null,
        citizenship_front_url: formData.citizenship_front_url || null, 
        citizenship_back_url: formData.citizenship_back_url || null,
        document_front_url: formData.license_front_url || null,
        agreement_url: formData.agreement_url || null,
        verification_status: formData.verification_status || 'pending',
      };

      if (formData.is_guest) {
        // Guest user: CREATE a new user_profiles entry (convert guest to registered)
        // Generate a UUID for the new user profile
        const newUserId = crypto.randomUUID();
        
        const { data: newProfile, error } = await supabase.from('user_profiles').insert({
          id: newUserId, // Explicitly provide UUID for id column
          ...profileData,
          role: 'customer',
        }).select().single();
        if (error) throw error;

        // Link the booking to this new user profile
        if (formData.guest_booking_id) {
          await supabase.from('bookings').update({ 
            user_id: newProfile.id,
            customer_name: profileData.full_name,
            customer_email: profileData.email,
            customer_phone: profileData.phone,
          }).eq('id', formData.guest_booking_id);
        }

        setShowEditModal(false);
        await fetch_();
        // Open the newly created profile in detail view
        setDetail({ ...newProfile, is_guest: false });
        toast.success('Guest converted to registered customer successfully!');
      } else {
        // Existing registered user: UPDATE
        const { error } = await supabase.from('user_profiles').update(profileData).eq('id', formData.id);
        if (error) throw error;
        setShowEditModal(false);
        await fetch_();
        if (detail?.id === formData.id) {
          const { data: refreshed } = await supabase.from('user_profiles').select('*').eq('id', formData.id).single();
          if (refreshed) setDetail({ ...refreshed, is_guest: false });
        }
        toast.success('Customer updated successfully!');
      }
    } catch (err: any) { toast.error('Failed to update customer: ' + err.message); } finally { setSaving(false); }
  };

  const handleDeleteCustomer = async (customer: any) => {
    const confirmed = window.confirm(`Are you sure you want to delete customer "${customer.full_name}"? This action cannot be undone.`);
    if (!confirmed) return;
    try {
      if (customer.is_guest) {
        toast.warning('Guest records come from bookings. To remove, delete the booking from the Bookings page.');
        return;
      }
      const { error } = await supabase.from('user_profiles').delete().eq('id', customer.id);
      if (error) throw error;
      if (detail?.id === customer.id) setDetail(null);
      await fetch_();
      toast.success('Customer deleted successfully.');
    } catch (err: any) { toast.error('Failed to delete customer: ' + err.message); }
  };

  const summary = useMemo(() => {
    const s = { total: customers.length, pending: 0, approved: 0, rejected: 0, guest: 0 };
    customers.forEach((c: any) => { const k = verifyMeta(c.verification_status, c.is_guest).key; if (k === 'guest') s.guest++; else if (k === 'pending' || k === 'not_submitted') s.pending++; else if (k === 'approved') s.approved++; else if (k === 'rejected') s.rejected++; });
    return s;
  }, [customers]);

  const filtered = useMemo(() => {
    return customers.filter((c: any) => {
      const q = search.toLowerCase();
      const matchQ = !q || [c.full_name, c.email, c.phone, c.verification_status, c.document_number, c.city, c.country, c.license_number, c.citizenship_number].some((f) => String(f || '').toLowerCase().includes(q));
      const k = verifyMeta(c.verification_status, c.is_guest).key;
      const matchTab = statusTab === 'all' || (statusTab === 'pending' && (k === 'pending' || k === 'not_submitted')) || (statusTab === 'guest' && k === 'guest') || statusTab === k;
      return matchQ && matchTab;
    });
  }, [customers, search, statusTab]);

  const chips = [
    { key: 'all', label: 'All', count: filtered.length },
    { key: 'guest', label: 'Guests', count: summary.guest },
    { key: 'pending', label: 'Pending', count: summary.pending },
    { key: 'approved', label: 'Approved', count: summary.approved },
    { key: 'rejected', label: 'Rejected', count: summary.rejected },
  ];

  // Shared form for Add/Edit
  const renderCustomerForm = (isEdit: boolean) => {
    const onSubmit = isEdit ? handleEditCustomer : handleAddCustomer;

    const DocUploadField = ({ label, fieldName, browseRef, cameraRef }: { label: string, fieldName: string, browseRef: React.RefObject<HTMLInputElement | null>, cameraRef: React.RefObject<HTMLInputElement | null> }) => {
      const isPdf = formData[fieldName]?.toLowerCase().endsWith('.pdf') || (formData[fieldName] && formData[fieldName].includes('application/pdf'));
      
      return (
      <div className="space-y-2">
        <span className="text-xs font-semibold">{label}</span>
        <div className="flex items-center gap-3">
          {formData[fieldName] ? (
            <div className="relative group">
              <button type="button" onClick={() => openLightbox(formData[fieldName], label)}
                className="flex h-24 w-36 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-white/10 dark:bg-slate-800 hover:border-[#1f7668] transition overflow-hidden">
                {isPdf ? (
                  <div className="flex flex-col items-center gap-1">
                    <span className="material-symbols-outlined text-[36px] text-red-500">picture_as_pdf</span>
                    <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">PDF — Click to view</p>
                  </div>
                ) : (
                  <div className="relative w-full h-full">
                    <img src={formData[fieldName]} alt={label}
                      className="w-full h-full object-cover rounded"
                      onError={(e) => { (e.target as HTMLImageElement).style.display='none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }}
                    />
                    <div className="hidden absolute inset-0 flex flex-col items-center justify-center gap-1">
                      <span className="material-symbols-outlined text-[28px] text-slate-400">broken_image</span>
                      <p className="text-[9px] text-slate-400">Click to view</p>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/30 rounded">
                      <span className="material-symbols-outlined text-white text-[22px]">zoom_in</span>
                    </div>
                  </div>
                )}
              </button>
              <button type="button" onClick={() => setFormData((p: any) => ({ ...p, [fieldName]: '' }))} className="absolute -right-2 -top-2 rounded-full bg-rose-500 p-0.5 text-white opacity-0 transition group-hover:opacity-100">
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>
            </div>
          ) : (
            <div className="flex h-24 w-36 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 dark:border-white/20 dark:bg-white/5">
              <span className="material-symbols-outlined text-[24px] text-slate-400">image</span>
            </div>
          )}
          <div className="flex-1">
            {/* Browse input (file picker) */}
            <input type="file" ref={browseRef as React.LegacyRef<HTMLInputElement>} accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => handleFileUpload(e, fieldName)} />
            {/* Camera input (mobile capture) */}
            <input type="file" ref={cameraRef as React.LegacyRef<HTMLInputElement>} accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFileUpload(e, fieldName)} />

            {isMobile ? (
              <div className="flex flex-col gap-1.5">
                <button type="button" onClick={() => cameraRef.current?.click()} disabled={uploadingDoc === fieldName}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1f7668]/30 bg-[#1f7668]/5 px-3 py-1.5 text-xs font-semibold text-[#1f7668] transition hover:bg-[#1f7668]/10 disabled:opacity-50 dark:border-[#1f7668]/40 dark:text-emerald-300">
                  <span className="material-symbols-outlined text-[14px]">photo_camera</span>
                  {uploadingDoc === fieldName ? 'Processing…' : 'Take Photo'}
                </button>
                <button type="button" onClick={() => browseRef.current?.click()} disabled={uploadingDoc === fieldName}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/10">
                  <span className="material-symbols-outlined text-[14px]">folder_open</span>
                  {uploadingDoc === fieldName ? 'Processing…' : 'Browse Files'}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => browseRef.current?.click()} disabled={uploadingDoc === fieldName}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/10">
                {uploadingDoc === fieldName ? 'Uploading…' : formData[fieldName] ? 'Replace Image' : 'Upload Image'}
              </button>
            )}
            <p className="mt-1 text-[10px] text-slate-400">JPG, PNG, WebP, PDF • Max 10MB</p>
          </div>
        </div>
      </div>
      );
    };

    return (
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">Personal Information</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1"><span className="text-xs font-semibold">Full Name <span className="text-rose-500">*</span></span><input type="text" value={formData.full_name || ''} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} required className={inp} placeholder="Enter full name" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Email</span><input type="email" value={formData.email || ''} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={inp} placeholder="email@example.com" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Phone</span><input type="tel" value={formData.phone || ''} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className={inp} placeholder="+977 98XXXXXXXX" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Gender</span><select value={formData.gender || ''} onChange={(e) => setFormData({ ...formData, gender: e.target.value })} className={inp}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Date of Birth</span><input type="date" value={formData.date_of_birth || ''} onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })} className={inp} /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Address</span><input type="text" value={formData.address || ''} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className={inp} placeholder="Street address" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">City</span><input type="text" value={formData.city || ''} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className={inp} placeholder="City" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Country</span><input type="text" value={formData.country || ''} onChange={(e) => setFormData({ ...formData, country: e.target.value })} className={inp} placeholder="Country" /></label>
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
          <h4 className="text-sm font-bold text-blue-800 dark:text-blue-200 mb-3"><span className="material-symbols-outlined text-[16px] align-middle mr-1">badge</span>License Details</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1"><span className="text-xs font-semibold">License Number</span><input type="text" value={formData.license_number || ''} onChange={(e) => setFormData({ ...formData, license_number: e.target.value })} className={inp} placeholder="License number" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">License Expiry</span><input type="date" value={formData.license_expiry || ''} onChange={(e) => setFormData({ ...formData, license_expiry: e.target.value })} className={inp} /></label>
          </div>
          <div className="mt-3">
            <DocUploadField label="License Front" fieldName="license_front_url" browseRef={licenseFrontRef} cameraRef={licenseFrontCamRef} />
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
          <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-200 mb-3"><span className="material-symbols-outlined text-[16px] align-middle mr-1">id_card</span>Citizenship / ID Details</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1"><span className="text-xs font-semibold">Citizenship Number</span><input type="text" value={formData.citizenship_number || ''} onChange={(e) => setFormData({ ...formData, citizenship_number: e.target.value })} className={inp} placeholder="Citizenship number" /></label>
            <label className="block space-y-1"><span className="text-xs font-semibold">Document Type</span><select value={formData.document_type || ''} onChange={(e) => setFormData({ ...formData, document_type: e.target.value })} className={inp}><option value="">Select</option><option value="citizenship">Citizenship</option><option value="passport">Passport</option><option value="national_id">National ID</option></select></label>
            <label className="block space-y-1 sm:col-span-2"><span className="text-xs font-semibold">Document Number</span><input type="text" value={formData.document_number || ''} onChange={(e) => setFormData({ ...formData, document_number: e.target.value })} className={inp} placeholder="Document number" /></label>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DocUploadField label="Citizenship Front" fieldName="citizenship_front_url" browseRef={citizenshipFrontRef} cameraRef={citizenshipFrontCamRef} />
            <DocUploadField label="Citizenship Back" fieldName="citizenship_back_url" browseRef={citizenshipBackRef} cameraRef={citizenshipBackCamRef} />
          </div>
        </div>

        {/* Agreement Section */}
        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
          <h4 className="text-sm font-bold text-blue-800 dark:text-blue-200 mb-3"><span className="material-symbols-outlined text-[16px] align-middle mr-1">description</span>Agreement Document</h4>
           <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Upload signed agreement as PDF, JPG, PNG, or WebP (max 10MB).</p>
          <div className="mt-3">
            {formData.agreement_url ? (
              <div className="relative group inline-block">
                <a href={formData.agreement_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                   <span className="material-symbols-outlined text-[18px] text-red-500">{String(formData.agreement_url).toLowerCase().includes('.pdf') ? 'picture_as_pdf' : 'image'}</span>
                   View Agreement
                </a>
                <button type="button" onClick={() => setFormData((p: any) => ({ ...p, agreement_url: '' }))} className="absolute -right-2 -top-2 rounded-full bg-rose-500 p-0.5 text-white opacity-0 transition group-hover:opacity-100">
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <input
                  ref={agreementRef}
                  type="file"
                   accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleAgreementUpload}
                  disabled={uploadingDoc === 'agreement'}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => agreementRef.current?.click()}
                  disabled={uploadingDoc === 'agreement'}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
                >
                   {uploadingDoc === 'agreement' ? 'Uploading...' : 'Upload Agreement'}
                </button>
              </div>
            )}
          </div>
        </div>
        {isEdit && (<div className="rounded-xl border border-slate-200 p-4 dark:border-white/10"><label className="block space-y-1"><span className="text-xs font-semibold">Verification Status</span><select value={formData.verification_status || 'pending'} onChange={(e) => setFormData({ ...formData, verification_status: e.target.value })} className={inp}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>)}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving || !!uploadingDoc} className="rounded-xl bg-[#1f7668] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50">{saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Customer'}</button>
          <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10">Cancel</button>
        </div>
      </form>
    );
  };

  const renderDetail = (row: any) => {
    const meta = verifyMeta(row.verification_status, row.is_guest);
    const progress = kycProgress(meta.key);
    const Field = ({ label, value }: { label: string, value: string }) => (
      <article className="rounded-xl border border-slate-200/90 bg-white/70 px-3 py-2 dark:border-white/10 dark:bg-slate-900/40">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{value || '\u2014'}</p>
      </article>
    );
    const Stat = ({ label, value }: { label: string, value: string }) => (
      <div className="rounded-xl border border-slate-200/80 bg-white/70 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/40">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 truncate text-xs font-semibold text-slate-800 dark:text-slate-200">{value || '\u2014'}</p>
      </div>
    );
    const Timeline = ({ label, value }: { label: string, value: string }) => (
      <div className="flex gap-2 rounded-xl border border-slate-200/80 bg-white/60 px-3 py-2 dark:border-white/10 dark:bg-slate-900/30">
        <span className="mt-0.5 inline-flex h-2.5 w-2.5 rounded-full bg-[#1f7668]"></span>
        <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">{value || '\u2014'}</p></div>
      </div>
    );
    const ActionBtn = ({ action, label, cls }: { action: string, label: string, cls: string }) => (
      <button disabled={updating || meta.key === action} onClick={() => handleVerification(row.id, action)} className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:opacity-40 ${cls}`}>{updating ? 'Updating\u2026' : label}</button>
    );

    return (
      <section className={`${panel} p-4 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => setDetail(null)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10">
            <span className="material-symbols-outlined text-[16px]">west</span> Back to Customers
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => openEditModal(row)} className="inline-flex items-center gap-1 rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
              <span className="material-symbols-outlined text-[14px]">edit</span> {row.is_guest ? 'Register & Edit' : 'Edit Customer'}
            </button>
            <button onClick={() => handleDeleteCustomer(row)} className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <span className="material-symbols-outlined text-[14px]">delete</span> Delete
            </button>
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${meta.cls}`}>{meta.label}</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5 xl:col-span-2">
            <div className="flex flex-wrap items-center gap-3">
              {row.avatar_url ? <img src={row.avatar_url} alt="" className="h-14 w-14 rounded-full object-cover" /> : <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(140deg,#1f7668,#1b5f8b)] text-base font-bold text-white">{initials(row.full_name)}</span>}
              <div className="min-w-0"><h3 className="truncate text-lg font-extrabold tracking-[-0.01em] text-slate-900 dark:text-slate-100">{row.full_name || 'Customer'}</h3><p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Customer Detail Page</p></div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="User ID" value={shortId(row.id)} />
              <Field label="Email" value={row.email} />
              <Field label="Phone" value={row.phone} />
              <Field label="Location" value={locText(row)} />
              <Field label="Gender" value={row.gender} />
              <Field label="Date of Birth" value={row.date_of_birth || '-'} />
              <Field label="Address" value={row.address || '-'} />
              <Field label="License Number" value={row.license_number || row.document_number || '-'} />
              <Field label="License Expiry" value={row.license_expiry || '-'} />
              <Field label="Citizenship Number" value={row.citizenship_number || '-'} />
              <Field label="Document Type" value={row.document_type || '-'} />
              <Field label="Document Number" value={row.document_number || '-'} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {row.email && <a href={`mailto:${row.email}`} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"><span className="material-symbols-outlined text-[14px]">mail</span>Email Customer</a>}
              {row.phone && <a href={`tel:${row.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"><span className="material-symbols-outlined text-[14px]">call</span>Call Customer</a>}
            </div>
          </article>
          <aside className="space-y-3">
            <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5">
              <h4 className="text-sm font-extrabold">{row.is_guest ? 'Guest Booking Info' : 'Verification Snapshot'}</h4>
              <div className="mt-3 grid grid-cols-1 gap-2 text-xs">
                <Stat label={row.is_guest ? 'Booking Date' : 'Trips'} value={row.is_guest ? fmtDt(row.created_at) : String(row.trips || 0)} />
                {!row.is_guest && <Stat label="Submitted" value={fmtDt(row.verification_submitted_at) || 'Pending'} />}
                {!row.is_guest && <Stat label="Reviewed" value={fmtDt(row.verification_reviewed_at) || 'Not reviewed yet'} />}
              </div>
              {!row.is_guest && (<div className="mt-3"><div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400"><span>KYC Completion</span><span>{progress}%</span></div><div className="mt-1 h-2 rounded-full bg-slate-200 dark:bg-white/10"><div className="h-2 rounded-full bg-[linear-gradient(90deg,#1f7668,#1b5f8b)] transition-all duration-500" style={{ width: `${progress}%` }}></div></div></div>)}
            </article>
            {!row.is_guest && (
              <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5">
                <h4 className="text-sm font-extrabold">Admin Actions</h4>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Update verification without leaving this focused page.</p>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {meta.key !== 'approved' && <ActionBtn action="approved" label="Approve" cls="border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-400/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10" />}
                  {meta.key !== 'rejected' && <ActionBtn action="rejected" label="Reject" cls="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-400/30 dark:text-rose-300 dark:hover:bg-rose-500/10" />}
                  {meta.key !== 'pending' && meta.key !== 'not_submitted' && <ActionBtn action="pending" label="Set Pending" cls="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-400/30 dark:text-amber-300 dark:hover:bg-amber-500/10" />}
                </div>
              </article>
            )}
          </aside>
        </div>

        {!row.is_guest && (
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <article className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
              <h4 className="text-sm font-extrabold text-blue-800 dark:text-blue-200"><span className="material-symbols-outlined text-[16px] align-middle mr-1">badge</span>License Document</h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Driving license front image uploaded by customer or admin.</p>
              {(row.license_front_url || row.document_front_url) ? (
                <div className="mt-3">
                  <div className="group inline-flex flex-col gap-2 rounded-2xl border border-blue-200 bg-white p-2.5 transition hover:border-[#1f7668]/40 dark:border-white/10 dark:bg-white/5 cursor-pointer"
                    onClick={() => openLightbox(row.license_front_url || row.document_front_url, 'License Front')}>
                    <div className="relative overflow-hidden rounded-xl">
                      <img src={row.license_front_url || row.document_front_url} alt="License front" className="h-48 w-full rounded-xl border border-slate-200 object-contain bg-white p-1 transition duration-300 group-hover:scale-[1.02] dark:border-white/10 dark:bg-slate-800" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/30 rounded-xl">
                        <span className="material-symbols-outlined text-white text-[32px]">zoom_in</span>
                      </div>
                    </div>
                    <p className="text-center text-xs font-semibold text-blue-700">License Front — Click to preview</p>
                  </div>
                </div>
              ) : (<p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">No license document uploaded</p>)}
            </article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
              <h4 className="text-sm font-extrabold text-emerald-800 dark:text-emerald-200"><span className="material-symbols-outlined text-[16px] align-middle mr-1">id_card</span>Citizenship Documents</h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Citizenship/ID images uploaded by customer or admin.</p>
              {(row.citizenship_front_url || row.citizenship_back_url) ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {row.citizenship_front_url && (
                    <div className="group inline-flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-white p-2.5 transition hover:border-[#1f7668]/40 dark:border-white/10 dark:bg-white/5 cursor-pointer"
                      onClick={() => openLightbox(row.citizenship_front_url, 'Citizenship Front')}>
                      <div className="relative overflow-hidden rounded-xl">
                        <img src={row.citizenship_front_url} alt="Citizenship front" className="h-44 w-full rounded-xl border border-slate-200 object-contain bg-white p-1 transition duration-300 group-hover:scale-[1.02] dark:border-white/10 dark:bg-slate-800" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/30 rounded-xl">
                          <span className="material-symbols-outlined text-white text-[32px]">zoom_in</span>
                        </div>
                      </div>
                      <p className="text-center text-xs font-semibold text-emerald-700">Citizenship Front</p>
                    </div>
                  )}
                  {row.citizenship_back_url && (
                    <div className="group inline-flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-white p-2.5 transition hover:border-[#1f7668]/40 dark:border-white/10 dark:bg-white/5 cursor-pointer"
                      onClick={() => openLightbox(row.citizenship_back_url, 'Citizenship Back')}>
                      <div className="relative overflow-hidden rounded-xl">
                        <img src={row.citizenship_back_url} alt="Citizenship back" className="h-44 w-full rounded-xl border border-slate-200 object-contain bg-white p-1 transition duration-300 group-hover:scale-[1.02] dark:border-white/10 dark:bg-slate-800" />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/30 rounded-xl">
                          <span className="material-symbols-outlined text-white text-[32px]">zoom_in</span>
                        </div>
                      </div>
                      <p className="text-center text-xs font-semibold text-emerald-700">Citizenship Back</p>
                    </div>
                  )}
                </div>
              ) : (<p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">No citizenship document uploaded</p>)}
            </article>
            <article className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-500/20 dark:bg-blue-500/5">
              <h4 className="text-sm font-extrabold text-blue-800 dark:text-blue-200"><span className="material-symbols-outlined text-[16px] align-middle mr-1">description</span>Agreement Document</h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Signed agreement document (PDF).</p>
              {row.agreement_url ? (
                <div className="mt-3 flex items-center gap-2">
                  <button type="button" onClick={() => openLightbox(row.agreement_url, 'Agreement Document')}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition">
                    <span className="material-symbols-outlined text-[18px] text-red-500">picture_as_pdf</span>
                    Preview Agreement PDF
                  </button>
                  <a href={row.agreement_url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400 transition">
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>
              ) : (<p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">No agreement document uploaded</p>)}
            </article>
          </div>
        )}

        {!row.is_guest && (
          <div className="mt-4">
            <article className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-white/5">
              <h4 className="text-sm font-extrabold">Verification Timeline</h4>
              <div className="mt-3 space-y-2">
                <Timeline label="Profile Created" value={fmtDt(row.created_at)} />
                <Timeline label="Verification Submitted" value={fmtDt(row.verification_submitted_at) || 'Pending'} />
                <Timeline label="Latest Admin Note" value={row.verification_notes || 'No note added yet'} />
                <Timeline label="Last Reviewed" value={fmtDt(row.verification_reviewed_at) || 'Not reviewed yet'} />
              </div>
            </article>
          </div>
        )}
      </section>
    );
  };

  const FocusCard = ({ c, i }: { c: any, i: number }) => {
    const meta = verifyMeta(c.verification_status, c.is_guest);
    return (
      <div style={{ animationDelay: `${Math.min(7, i) * 26}ms` }}
        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 p-4 text-left shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:scale-[1.01] hover:border-[#1f7668]/40 hover:shadow-[0_22px_38px_rgba(15,23,42,0.14)] dark:border-white/10 dark:bg-white/5 dark:hover:border-[#1f7668]/50">
        <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#1f7668]/10 blur-2xl transition duration-300 group-hover:scale-110"></span>
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {c.avatar_url ? <img src={c.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" /> : <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#1f7668,#1b5f8b)] text-sm font-bold text-white">{initials(c.full_name)}</span>}
              <div className="min-w-0"><p className="truncate text-sm font-extrabold text-slate-900 dark:text-slate-100">{c.full_name || 'Customer'}</p><p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{c.email || 'No email'}</p></div>
            </div>
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${meta.cls}`}>{meta.label}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-white/70 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/40"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Trips</p><p className="mt-1 truncate font-semibold text-slate-800 dark:text-slate-200">{c.trips || 0}</p></div>
            <div className="rounded-xl border border-slate-200/80 bg-white/70 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/40"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Phone</p><p className="mt-1 truncate font-semibold text-slate-800 dark:text-slate-200">{c.phone || '-'}</p></div>
            <div className="rounded-xl border border-slate-200/80 bg-white/70 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/40"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">License</p><p className="mt-1 truncate font-semibold text-slate-800 dark:text-slate-200">{c.license_number || c.document_number || '-'}</p></div>
            <div className="rounded-xl border border-slate-200/80 bg-white/70 px-2.5 py-2 dark:border-white/10 dark:bg-slate-900/40"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Location</p><p className="mt-1 truncate font-semibold text-slate-800 dark:text-slate-200">{locText(c)}</p></div>
          </div>
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <button onClick={() => setDetail(c)} className="inline-flex items-center gap-1 rounded-full border border-[#1f7668]/25 bg-[#1f7668]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.13em] text-[#1f7668] transition hover:bg-[#1f7668] hover:text-white dark:border-[#1f7668]/40 dark:text-emerald-300">
              <span>View Details</span>
              <span className="material-symbols-outlined text-[14px]">east</span>
            </button>
            <button onClick={(e) => { e.stopPropagation(); openEditModal(c); }} className="inline-flex items-center gap-1 rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.13em] text-blue-700 transition hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
              <span className="material-symbols-outlined text-[13px]">edit</span> {c.is_guest ? 'Register & Edit' : 'Edit'}
            </button>
            <button onClick={(e) => { e.stopPropagation(); handleDeleteCustomer(c); }} className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.13em] text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <span className="material-symbols-outlined text-[13px]">delete</span> Delete
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Customer Management</p><h2 className={heading}>All Customers &amp; Guest Bookings</h2></div>
        <button onClick={openAddModal} className="inline-flex items-center gap-1 rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#185f54]"><span className="material-symbols-outlined text-[16px]">person_add</span> Add Customer</button>
      </header>

      <section className={`${panel} p-4 sm:p-5`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          {[{ l: 'Total Customers', v: summary.total, c: 'text-slate-700 dark:text-slate-200' }, { l: 'Guest Bookings', v: summary.guest, c: 'text-blue-700 dark:text-blue-300' }, { l: 'Pending Review', v: summary.pending, c: 'text-amber-700 dark:text-amber-300' }, { l: 'Approved', v: summary.approved, c: 'text-emerald-700 dark:text-emerald-300' }, { l: 'Rejected', v: summary.rejected, c: 'text-rose-700 dark:text-rose-300' }].map((t, i) => (
            <article key={i} className="rounded-xl border border-slate-200 p-3 dark:border-white/10"><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{t.l}</p><p className={`mt-1 text-lg font-extrabold ${t.c}`}>{t.v}</p></article>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={fetch_} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold transition hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10">Refresh</button>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{detail ? `Viewing: ${detail.full_name || 'Customer'}` : 'Click any customer to view details. Guest customers are from direct bookings.'}</p>
        </div>
      </section>

      {detail ? renderDetail(detail) : (
        <>
          <section className={`${panel} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-base font-extrabold">Registered Customers</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Focused view with quick hover insights and direct detail-page navigation.</p></div>
              <p className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-600 dark:border-white/10 dark:text-slate-300">{filtered.length} visible</p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {chips.map((ch) => (<button key={ch.key} onClick={() => setStatusTab(ch.key)} className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.11em] transition ${statusTab === ch.key ? 'border-[#1f7668] bg-[#1f7668] text-white' : 'border-slate-200 text-slate-600 hover:border-[#1f7668] hover:text-[#1f7668] dark:border-white/10 dark:text-slate-300'}`}>{ch.label} ({ch.count})</button>))}
            </div>
            <div className="mt-3"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers\u2026" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-100" /></div>
            {loading ? <div className="py-8 text-center text-sm text-slate-400">Loading\u2026</div> : filtered.length === 0 ? (
              <div className="py-8 text-center"><span className="material-symbols-outlined text-[48px] text-slate-300 dark:text-slate-600">group_off</span><p className="mt-3 text-sm font-semibold text-slate-500">No customers found</p></div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map((c, i) => <FocusCard key={c.id} c={c} i={i} />)}</div>
            )}
          </section>
          <section className={`${panel} p-4 sm:p-5`}>
            <h3 className="text-base font-extrabold">Professional Status Guide</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {[{ t: 'Pending', tone: 'Amber', d: 'Customer profile is waiting for verification submission or review.' }, { t: 'Pending Review', tone: 'Amber', d: 'Customer submitted KYC data and waits for admin decision.' }, { t: 'Approved', tone: 'Green', d: 'Identity verified and trusted for full account usage.' }].map((g, i) => (
                <article key={i} className="rounded-xl border border-slate-200 p-3 dark:border-white/10"><p className="text-sm font-bold">{g.t}</p><p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{g.tone}</p><p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{g.d}</p></article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Document Lightbox Modal */}
      {lightbox && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center" onClick={closeLightbox}>
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
          {/* Modal */}
          <div className="relative z-10 flex flex-col items-center max-w-5xl w-full mx-4" onClick={(e) => e.stopPropagation()}>
            {/* Header bar */}
            <div className="flex items-center justify-between w-full mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-white text-[20px]">{lightbox.isPdf ? 'picture_as_pdf' : 'image'}</span>
                <span className="text-white font-bold text-sm">{lightbox.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <a href={lightbox.url} download target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition">
                  <span className="material-symbols-outlined text-[15px]">download</span>
                  Download
                </a>
                <a href={lightbox.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition">
                  <span className="material-symbols-outlined text-[15px]">open_in_new</span>
                  Open
                </a>
                <button onClick={closeLightbox}
                  className="inline-flex items-center justify-center rounded-full bg-white/10 hover:bg-white/30 border border-white/20 h-8 w-8 text-white transition">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>
            {/* Content */}
            <div className="w-full rounded-2xl overflow-hidden bg-[#111] border border-white/10 shadow-2xl" style={{ maxHeight: '80vh' }}>
              {lightbox.isPdf ? (
                <iframe
                  src={lightbox.url}
                  className="w-full"
                  style={{ height: '80vh', border: 'none' }}
                  title={lightbox.label}
                />
              ) : (
                <div className="flex items-center justify-center p-4 bg-[#111]" style={{ minHeight: '50vh', maxHeight: '80vh' }}>
                  <img
                    src={lightbox.url}
                    alt={lightbox.label}
                    className="max-w-full max-h-full rounded-xl object-contain"
                    style={{ maxHeight: '75vh' }}
                  />
                </div>
              )}
            </div>
            {/* Footer hint */}
            <p className="mt-3 text-white/40 text-xs">Click outside or press the ✕ button to close</p>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowAddModal(false)}></div>
          <div className="relative w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1a2228]">
            <div className="mb-4 flex items-center justify-between">
              <div><h3 className="text-lg font-extrabold">Add New Customer</h3><p className="text-xs text-slate-500 dark:text-slate-400">Fill in the customer details below</p></div>
              <button onClick={() => setShowAddModal(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"><span className="material-symbols-outlined">close</span></button>
            </div>
            {renderCustomerForm(false)}
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowEditModal(false)}></div>
          <div className="relative w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#1a2228]">
            <div className="mb-4 flex items-center justify-between">
              <div><h3 className="text-lg font-extrabold">Edit Customer</h3><p className="text-xs text-slate-500 dark:text-slate-400">Update customer details, license and citizenship</p></div>
              <button onClick={() => setShowEditModal(false)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10"><span className="material-symbols-outlined">close</span></button>
            </div>
            {renderCustomerForm(true)}
          </div>
        </div>
      )}
    </div>
  );
}
