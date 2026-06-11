'use client';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { jsPDF } from 'jspdf';

const panel = 'rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f7668] dark:border-white/10 dark:bg-white/5 dark:text-slate-100';

const conditionColor = (c: string) => {
  if (c === 'good') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  if (c === 'resolved') return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  if (c === 'in_progress') return 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300';
  if (c === 'pending') return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300';
  if (c === 'minor_damage' || c === 'damaged') return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300';
  if (c === 'major_damage') return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
  if (c === 'missing') return 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300';
  return 'bg-slate-100 text-slate-600';
};

const conditionLabel = (c: string) => {
  if (c === 'good') return 'Good';
  if (c === 'resolved') return 'Completed';
  if (c === 'in_progress') return 'In Progress';
  if (c === 'pending') return 'Pending';
  if (c === 'minor_damage') return 'Minor Damage';
  if (c === 'major_damage') return 'Major Damage';
  if (c === 'missing') return 'Missing';
  return c;
};

export default function InspectionHistory() {
  const toast = useToast();
  const [inspections, setInspections] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [selectedInspection, setSelectedInspection] = useState<any>(null);
  const [showDamageInvoice, setShowDamageInvoice] = useState(false);
  const [damageInvoiceData, setDamageInvoiceData] = useState<any>(null);
  const [customerDetails, setCustomerDetails] = useState<{
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    bookingCode: string;
    bookingId: string;
  } | null>(null);

  // Fetch customer details when an inspection is selected
  useEffect(() => {
    const fetchCustomerDetails = async () => {
      if (!selectedInspection?.booking_id) {
        setCustomerDetails(null);
        return;
      }
      try {
        const { data: booking } = await supabase
          .from('bookings')
          .select('id, customer_name, customer_phone, customer_email, booking_code')
          .eq('id', selectedInspection.booking_id)
          .maybeSingle();
        if (booking) {
          setCustomerDetails({
            customerName: booking.customer_name || '',
            customerPhone: booking.customer_phone || '',
            customerEmail: booking.customer_email || '',
            bookingCode: booking.booking_code || selectedInspection.booking_id.slice(0, 8),
            bookingId: booking.id,
          });
        } else {
          setCustomerDetails(null);
        }
      } catch (err) {
        console.log('Could not fetch customer details:', err);
        setCustomerDetails(null);
      }
    };
    fetchCustomerDetails();
  }, [selectedInspection]);

  useEffect(() => {
    fetchData();

    // Real-time subscription for auto-refresh
    const channel = supabase
      .channel('inspections-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_inspections' }, () => {
        fetchData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inspection_items' }, () => {
        fetchData();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [{ data: insp }, { data: vehs }] = await Promise.all([
        supabase.from('vehicle_inspections')
          .select('*, inspection_items(*)')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('vehicles').select('id, name, brand, vehicle_number').order('name'),
      ]);
      setInspections(insp || []);
      setVehicles(vehs || []);
    } catch (err) {
      console.error('Error loading inspections:', err);
    }
    setLoading(false);
  };

  const generateDamageInvoice = async (inspection: any, damagedItems: any[]) => {
    // Fetch customer details from the booking
    let customerName = '';
    let customerPhone = '';
    let customerEmail = '';
    let bookingCode = '';
    
    if (inspection.booking_id) {
      try {
        const { data: booking } = await supabase
          .from('bookings')
          .select('customer_name, customer_phone, customer_email, booking_code')
          .eq('id', inspection.booking_id)
          .maybeSingle();
        if (booking) {
          customerName = booking.customer_name || '';
          customerPhone = booking.customer_phone || '';
          customerEmail = booking.customer_email || '';
          bookingCode = booking.booking_code || inspection.booking_id.slice(0, 8);
        }
      } catch (err) {
        console.log('Could not fetch booking details:', err);
        bookingCode = inspection.booking_id?.slice(0, 8) || '';
      }
    }

    // Set editable invoice data and open modal
    setDamageInvoiceData({
      invoiceNumber: `DMG-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      date: new Date(inspection.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      vehicleName: getVehicleName(inspection.vehicle_id),
      vehicleNumber: getVehicleNumber(inspection.vehicle_id),
      customerName,
      customerPhone,
      customerEmail,
      bookingCode,
      inspectionType: inspection.inspection_type === 'before_trip' ? 'Before Trip' : 'After Trip',
      items: damagedItems.map((it: any) => ({
        id: it.id || null,
        partName: it.part_name || '',
        condition: conditionLabel(it.condition),
        conditionDb: it.condition,
        description: it.damage_description || '',
        cost: Number(it.repair_cost || 0),
      })),
      notes: inspection.notes || '',
    });
    setShowDamageInvoice(true);
  };

  // Reverse condition label to DB value
  const conditionToDb = (label: string): string => {
    const map: Record<string, string> = {
      'Good': 'good',
      'Minor Damage': 'minor_damage',
      'Major Damage': 'major_damage',
      'Missing': 'missing',
      'Pending': 'pending',
      'In Progress': 'in_progress',
      'Completed': 'resolved',
    };
    return map[label] || label.toLowerCase().replace(/\s+/g, '_');
  };

  // Save all invoice items to the DB (updates existing, inserts new ones)
  const saveInspectionItemsToDb = async (d: any) => {
    if (!selectedInspection?.id) return;
    const dbItems = selectedInspection.inspection_items || [];
    const usedDbIds = new Set<string>();

    for (let i = 0; i < d.items.length; i++) {
      const editedItem = d.items[i];
      // Match by stored ID first, then by part_name, then by index
      let matchingItem = editedItem.id ? dbItems.find((it: any) => it.id === editedItem.id) : null;
      if (!matchingItem) {
        matchingItem = dbItems.find((it: any) => it.part_name === editedItem.partName && !usedDbIds.has(it.id));
      }
      if (!matchingItem && dbItems[i] && !usedDbIds.has(dbItems[i]?.id)) {
        matchingItem = dbItems[i];
      }

      if (matchingItem?.id) {
        // Update existing item
        usedDbIds.add(matchingItem.id);
        await supabase.from('inspection_items').update({
          part_name: editedItem.partName,
          condition: conditionToDb(editedItem.condition),
          damage_description: editedItem.description || null,
          repair_cost: Number(editedItem.cost) || 0,
        }).eq('id', matchingItem.id);
      } else {
        // Insert new item (added from invoice editor)
        await supabase.from('inspection_items').insert({
          inspection_id: selectedInspection.id,
          part_id: `invoice-${Date.now()}-${i}`,
          part_name: editedItem.partName,
          condition: conditionToDb(editedItem.condition),
          damage_description: editedItem.description || null,
          repair_cost: Number(editedItem.cost) || 0,
        });
      }
    }

    // Update notes on the inspection
    await supabase.from('vehicle_inspections').update({
      notes: d.notes || null,
    }).eq('id', selectedInspection.id);
  };

  const downloadDamageInvoicePDF = async () => {
    if (!damageInvoiceData) return;
    const d = damageInvoiceData;

    // Save edited values back to inspection_items in the database
    if (selectedInspection?.id) {
      try {
        await saveInspectionItemsToDb(d);
        toast.success('Changes saved to inspection records!');
        await fetchData();
        const { data: refreshed } = await supabase
          .from('vehicle_inspections')
          .select('*, inspection_items(*)')
          .eq('id', selectedInspection.id)
          .single();
        if (refreshed) setSelectedInspection(refreshed);
      } catch (err: any) {
        console.error('Failed to save edits:', err);
        toast.error('Failed to save: ' + (err?.message || 'Unknown error'));
      }
    }

    // Generate PDF
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();
    const m = 20;
    let y = 18;

    // Company header
    doc.setFontSize(16);
    doc.setTextColor(20, 95, 89);
    doc.text('A.S. MOBILITY PVT. LTD.', pw / 2, y, { align: 'center' });
    y += 5;
    doc.setFontSize(8);
    doc.setTextColor(20, 95, 89);
    doc.text('DRIVE | RENT | TRUST', pw / 2, y, { align: 'center' });
    y += 4;
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text('Banasthali, Kathmandu, Nepal | +977 970-452-0781 | info@asselfdrive.com', pw / 2, y, { align: 'center' });
    y += 4;
    doc.setDrawColor(20, 95, 89); doc.setLineWidth(0.5);
    doc.line(m, y, pw - m, y);
    y += 8;

    // Title
    doc.setFontSize(13);
    doc.setTextColor(180, 30, 30);
    doc.text('VEHICLE DAMAGE INVOICE', pw / 2, y, { align: 'center' });
    y += 8;

    // Invoice info
    doc.setFontSize(9); doc.setTextColor(30);
    doc.text(`Invoice #: ${d.invoiceNumber}`, m, y);
    doc.text(`Date: ${d.date}`, pw - m, y, { align: 'right' });
    y += 6;
    doc.text(`Booking Ref: ${d.bookingCode}`, m, y);
    doc.text(`Inspection: ${d.inspectionType}`, pw - m, y, { align: 'right' });
    y += 10;

    // Customer & Vehicle info boxes
    doc.setFillColor(245, 245, 245);
    doc.rect(m, y, (pw - m * 2) / 2 - 3, 22, 'F');
    doc.rect(m + (pw - m * 2) / 2 + 3, y, (pw - m * 2) / 2 - 3, 22, 'F');
    doc.setFontSize(8); doc.setTextColor(100);
    doc.text('CUSTOMER', m + 3, y + 5);
    doc.text('VEHICLE', m + (pw - m * 2) / 2 + 6, y + 5);
    doc.setFontSize(9); doc.setTextColor(30);
    doc.text(d.customerName || 'N/A', m + 3, y + 11);
    doc.text(d.customerPhone || '', m + 3, y + 16);
    doc.text(d.customerEmail || '', m + 3, y + 21);
    doc.text(d.vehicleName, m + (pw - m * 2) / 2 + 6, y + 11);
    doc.text(`No: ${d.vehicleNumber}`, m + (pw - m * 2) / 2 + 6, y + 16);
    y += 28;

    // Table header
    doc.setFillColor(30, 30, 30);
    doc.rect(m, y, pw - m * 2, 7, 'F');
    doc.setFontSize(8); doc.setTextColor(255);
    doc.text('S.N', m + 3, y + 5);
    doc.text('Part', m + 12, y + 5);
    doc.text('Condition', m + 70, y + 5);
    doc.text('Description', m + 100, y + 5);
    doc.text('Cost (NPR)', pw - m - 3, y + 5, { align: 'right' });
    y += 9;

    // Items
    let total = 0;
    doc.setTextColor(30);
    d.items.forEach((item: any, i: number) => {
      if (y > 265) { doc.addPage(); y = 20; }
      doc.setFontSize(9);
      doc.text(`${i + 1}`, m + 3, y + 4);
      doc.text(item.partName, m + 12, y + 4);
      doc.text(item.condition, m + 70, y + 4);
      const desc = doc.splitTextToSize(item.description || '-', 35);
      doc.text(desc[0], m + 100, y + 4);
      doc.text(item.cost.toLocaleString(), pw - m - 3, y + 4, { align: 'right' });
      total += item.cost;
      y += 7;
      doc.setDrawColor(230); doc.line(m, y, pw - m, y); y += 1;
    });

    // Total
    y += 4;
    doc.setFontSize(11); doc.setTextColor(180, 30, 30);
    doc.text(`TOTAL: NPR ${total.toLocaleString()}`, pw - m - 3, y, { align: 'right' });
    y += 10;

    // Notes
    if (d.notes) {
      doc.setFontSize(8); doc.setTextColor(100);
      doc.text(`Notes: ${d.notes}`, m, y);
      y += 8;
    }

    // Footer
    doc.setDrawColor(200); doc.line(m, y, pw - m, y); y += 6;
    doc.setFontSize(8); doc.setTextColor(100);
    doc.text('Generated by A.S. Mobility Pvt. Ltd. Vehicle Inspection System', pw / 2, y, { align: 'center' });

    doc.save(`Damage-Invoice-${d.invoiceNumber}.pdf`);
    toast.success('Damage invoice PDF downloaded!');
    setShowDamageInvoice(false);
  };

  const saveInvoiceEditsOnly = async () => {
    if (!damageInvoiceData || !selectedInspection?.id) return;
    const d = damageInvoiceData;
    try {
      await saveInspectionItemsToDb(d);
      toast.success('Invoice edits saved successfully!');
      await fetchData();
      const { data: refreshed } = await supabase
        .from('vehicle_inspections')
        .select('*, inspection_items(*)')
        .eq('id', selectedInspection.id)
        .single();
      if (refreshed) setSelectedInspection(refreshed);
      setShowDamageInvoice(false);
    } catch (err: any) {
      console.error('Failed to save edits:', err);
      toast.error('Failed to save: ' + (err?.message || 'Unknown error'));
    }
  };

  const filtered = useMemo(() => {
    return inspections.filter((i: any) => {
      if (vehicleFilter && i.vehicle_id !== vehicleFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        const veh = vehicles.find((v: any) => v.id === i.vehicle_id);
        const hay = `${veh?.name || ''} ${veh?.brand || ''} ${veh?.vehicle_number || ''} ${i.inspection_type} ${i.overall_condition}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inspections, vehicleFilter, search, vehicles]);

  const getVehicleName = (vehicleId: string) => {
    const v = vehicles.find((veh: any) => veh.id === vehicleId);
    return v ? `${v.brand || ''} ${v.name}`.trim() : 'Unknown Vehicle';
  };

  const getVehicleNumber = (vehicleId: string) => {
    const v = vehicles.find((veh: any) => veh.id === vehicleId);
    return v?.vehicle_number || '';
  };

  // Get both before and after inspections for the same booking
  const getBothInspections = (inspection: any) => {
    const bookingId = inspection.booking_id;
    if (!bookingId) return { before: null, after: null };
    
    const beforeInsp = inspections.find((i: any) => 
      i.booking_id === bookingId && 
      i.inspection_type === 'before_trip'
    );
    const afterInsp = inspections.find((i: any) => 
      i.booking_id === bookingId && 
      i.inspection_type === 'after_trip'
    );
    
    return { before: beforeInsp || null, after: afterInsp || null };
  };

  // Get combined parts list from both inspections
  const getCombinedParts = (beforeInsp: any, afterInsp: any) => {
    const partsMap = new Map<string, any>();
    
    // Add before trip items
    const beforeItems = beforeInsp?.inspection_items || [];
    beforeItems.forEach((item: any) => {
      const key = item.part_name || item.part_id;
      partsMap.set(key, {
        partName: item.part_name,
        partId: item.part_id,
        beforeId: item.id,
        beforeCondition: item.condition,
        beforeDescription: item.damage_description,
        beforeCost: item.repair_cost || 0,
        afterId: null,
        afterCondition: null,
        afterDescription: null,
        afterCost: 0,
      });
    });
    
    // Add/merge after trip items
    const afterItems = afterInsp?.inspection_items || [];
    afterItems.forEach((item: any) => {
      const key = item.part_name || item.part_id;
      if (partsMap.has(key)) {
        const existing = partsMap.get(key);
        existing.afterId = item.id;
        existing.afterCondition = item.condition;
        existing.afterDescription = item.damage_description;
        existing.afterCost = item.repair_cost || 0;
      } else {
        partsMap.set(key, {
          partName: item.part_name,
          partId: item.part_id,
          beforeId: null,
          beforeCondition: null,
          beforeDescription: null,
          beforeCost: 0,
          afterId: item.id,
          afterCondition: item.condition,
          afterDescription: item.damage_description,
          afterCost: item.repair_cost || 0,
        });
      }
    });
    
    return Array.from(partsMap.values());
  };

  // Generate combined damage invoice with before and after data
  const generateCombinedDamageInvoice = async (beforeInsp: any, afterInsp: any) => {
    const inspection = afterInsp || beforeInsp;
    let customerName = '';
    let customerPhone = '';
    let customerEmail = '';
    let bookingCode = '';
    
    if (inspection?.booking_id) {
      try {
        const { data: booking } = await supabase
          .from('bookings')
          .select('customer_name, customer_phone, customer_email, booking_code')
          .eq('id', inspection.booking_id)
          .maybeSingle();
        if (booking) {
          customerName = booking.customer_name || '';
          customerPhone = booking.customer_phone || '';
          customerEmail = booking.customer_email || '';
          bookingCode = booking.booking_code || inspection.booking_id.slice(0, 8);
        }
      } catch (err) {
        console.log('Could not fetch booking details:', err);
        bookingCode = inspection.booking_id?.slice(0, 8) || '';
      }
    }

    const combinedParts = getCombinedParts(beforeInsp, afterInsp);
    
    // Filter to only parts with issues (before or after not good)
    const damagedParts = combinedParts.filter(p => 
      (p.beforeCondition && p.beforeCondition !== 'good') || 
      (p.afterCondition && p.afterCondition !== 'good')
    );

    setDamageInvoiceData({
      invoiceNumber: `DMG-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      vehicleName: getVehicleName(inspection?.vehicle_id),
      vehicleNumber: getVehicleNumber(inspection?.vehicle_id),
      customerName,
      customerPhone,
      customerEmail,
      bookingCode,
      inspectionType: beforeInsp && afterInsp ? 'Before & After Trip' : (beforeInsp ? 'Before Trip' : 'After Trip'),
      hasBoth: !!(beforeInsp && afterInsp),
      beforeInspectionId: beforeInsp?.id,
      afterInspectionId: afterInsp?.id,
      items: damagedParts.map((p: any) => ({
        partName: p.partName,
        beforeId: p.beforeId,
        afterId: p.afterId,
        beforeCondition: conditionLabel(p.beforeCondition || 'good'),
        afterCondition: conditionLabel(p.afterCondition || 'good'),
        beforeDescription: p.beforeDescription || '',
        afterDescription: p.afterDescription || '',
        beforeCost: Number(p.beforeCost || 0),
        afterCost: Number(p.afterCost || 0),
      })),
      beforeNotes: beforeInsp?.notes || '',
      afterNotes: afterInsp?.notes || '',
    });
    setShowDamageInvoice(true);
  };

  // Save combined invoice items to both inspections
  const saveCombinedInvoiceItems = async (d: any) => {
    // Save before trip items
    if (d.beforeInspectionId) {
      for (const item of d.items) {
        if (item.beforeId) {
          await supabase.from('inspection_items').update({
            part_name: item.partName,
            condition: conditionToDb(item.beforeCondition),
            damage_description: item.beforeDescription || null,
            repair_cost: Number(item.beforeCost) || 0,
          }).eq('id', item.beforeId);
        }
      }
      await supabase.from('vehicle_inspections').update({
        notes: d.beforeNotes || null,
      }).eq('id', d.beforeInspectionId);
    }

    // Save after trip items
    if (d.afterInspectionId) {
      for (const item of d.items) {
        if (item.afterId) {
          await supabase.from('inspection_items').update({
            part_name: item.partName,
            condition: conditionToDb(item.afterCondition),
            damage_description: item.afterDescription || null,
            repair_cost: Number(item.afterCost) || 0,
          }).eq('id', item.afterId);
        }
      }
      await supabase.from('vehicle_inspections').update({
        notes: d.afterNotes || null,
      }).eq('id', d.afterInspectionId);
    }
  };

  // Download combined damage invoice PDF
  const downloadCombinedDamageInvoicePDF = async () => {
    if (!damageInvoiceData) return;
    const d = damageInvoiceData;

    // Save changes first
    try {
      await saveCombinedInvoiceItems(d);
      toast.success('Changes saved!');
      await fetchData();
    } catch (err: any) {
      console.error('Failed to save:', err);
      toast.error('Failed to save: ' + (err?.message || 'Unknown error'));
    }

    // Generate PDF
    const doc = new jsPDF();
    const pw = doc.internal.pageSize.getWidth();
    const m = 15;
    let y = 15;

    // Header
    doc.setFontSize(14);
    doc.setTextColor(20, 95, 89);
    doc.text('A.S. MOBILITY PVT. LTD.', pw / 2, y, { align: 'center' });
    y += 4;
    doc.setFontSize(7);
    doc.setTextColor(20, 95, 89);
    doc.text('DRIVE | RENT | TRUST', pw / 2, y, { align: 'center' });
    y += 4;
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text('Banasthali, Kathmandu, Nepal | +977 970-452-0781', pw / 2, y, { align: 'center' });
    y += 4;
    doc.setDrawColor(20, 95, 89);
    doc.line(m, y, pw - m, y);
    y += 6;

    // Title
    doc.setFontSize(12);
    doc.setTextColor(180, 30, 30);
    doc.text('VEHICLE DAMAGE INSPECTION REPORT', pw / 2, y, { align: 'center' });
    y += 6;
    if (d.hasBoth) {
      doc.setFontSize(9);
      doc.setTextColor(30, 100, 180);
      doc.text('(Before & After Trip Comparison)', pw / 2, y, { align: 'center' });
      y += 5;
    }
    y += 3;

    // Info
    doc.setFontSize(9);
    doc.setTextColor(30);
    doc.text(`Invoice #: ${d.invoiceNumber}`, m, y);
    doc.text(`Date: ${d.date}`, pw - m, y, { align: 'right' });
    y += 5;
    doc.text(`Booking Ref: ${d.bookingCode}`, m, y);
    y += 8;

    // Customer & Vehicle
    doc.setFillColor(245, 245, 245);
    doc.rect(m, y, (pw - m * 2) / 2 - 2, 20, 'F');
    doc.rect(m + (pw - m * 2) / 2 + 2, y, (pw - m * 2) / 2 - 2, 20, 'F');
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text('CUSTOMER', m + 3, y + 4);
    doc.text('VEHICLE', m + (pw - m * 2) / 2 + 5, y + 4);
    doc.setFontSize(9);
    doc.setTextColor(30);
    doc.text(d.customerName || 'N/A', m + 3, y + 10);
    doc.text(d.customerPhone || '', m + 3, y + 15);
    doc.text(d.vehicleName, m + (pw - m * 2) / 2 + 5, y + 10);
    doc.text(`No: ${d.vehicleNumber}`, m + (pw - m * 2) / 2 + 5, y + 15);
    y += 26;

    // Table header
    doc.setFillColor(30, 30, 30);
    const colWidths = d.hasBoth ? [8, 35, 25, 25, 40, 22, 22] : [8, 50, 30, 50, 30];
    doc.rect(m, y, pw - m * 2, 7, 'F');
    doc.setFontSize(7);
    doc.setTextColor(255);
    let xPos = m + 2;
    doc.text('S.N', xPos, y + 5);
    xPos += colWidths[0];
    doc.text('Part', xPos, y + 5);
    xPos += colWidths[1];
    if (d.hasBoth) {
      doc.text('Before', xPos, y + 5);
      xPos += colWidths[2];
      doc.text('After', xPos, y + 5);
      xPos += colWidths[3];
      doc.text('Description', xPos, y + 5);
      xPos += colWidths[4];
      doc.text('Before NPR', xPos, y + 5);
      xPos += colWidths[5];
      doc.text('After NPR', xPos, y + 5);
    } else {
      doc.text('Condition', xPos, y + 5);
      xPos += colWidths[2];
      doc.text('Description', xPos, y + 5);
      xPos += colWidths[3];
      doc.text('Cost (NPR)', xPos, y + 5);
    }
    y += 9;

    // Items
    let totalBefore = 0;
    let totalAfter = 0;
    doc.setTextColor(30);
    d.items.forEach((item: any, i: number) => {
      if (y > 265) { doc.addPage(); y = 15; }
      doc.setFontSize(8);
      xPos = m + 2;
      doc.text(`${i + 1}`, xPos, y + 4);
      xPos += colWidths[0];
      doc.text(item.partName?.slice(0, 20) || '', xPos, y + 4);
      xPos += colWidths[1];
      if (d.hasBoth) {
        doc.text(item.beforeCondition?.slice(0, 12) || '-', xPos, y + 4);
        xPos += colWidths[2];
        doc.text(item.afterCondition?.slice(0, 12) || '-', xPos, y + 4);
        xPos += colWidths[3];
        const desc = (item.afterDescription || item.beforeDescription || '-').slice(0, 25);
        doc.text(desc, xPos, y + 4);
        xPos += colWidths[4];
        doc.text((item.beforeCost || 0).toLocaleString(), xPos, y + 4);
        xPos += colWidths[5];
        doc.text((item.afterCost || 0).toLocaleString(), xPos, y + 4);
        totalBefore += item.beforeCost || 0;
        totalAfter += item.afterCost || 0;
      } else {
        const cond = item.afterCondition || item.beforeCondition || '-';
        doc.text(cond, xPos, y + 4);
        xPos += colWidths[2];
        doc.text((item.afterDescription || item.beforeDescription || '-').slice(0, 30), xPos, y + 4);
        xPos += colWidths[3];
        const cost = item.afterCost || item.beforeCost || 0;
        doc.text(cost.toLocaleString(), xPos, y + 4);
        totalAfter += cost;
      }
      y += 6;
      doc.setDrawColor(230);
      doc.line(m, y, pw - m, y);
      y += 1;
    });

    // Totals
    y += 4;
    doc.setFontSize(10);
    doc.setTextColor(180, 30, 30);
    if (d.hasBoth) {
      doc.text(`Before Trip Total: NPR ${totalBefore.toLocaleString()}`, m, y);
      doc.text(`After Trip Total: NPR ${totalAfter.toLocaleString()}`, pw - m, y, { align: 'right' });
      y += 6;
      const diff = totalAfter - totalBefore;
      if (diff > 0) {
        doc.setTextColor(200, 0, 0);
        doc.text(`NEW DAMAGE COST: NPR ${diff.toLocaleString()}`, pw / 2, y, { align: 'center' });
      } else {
        doc.setTextColor(0, 150, 0);
        doc.text('No new damage charges', pw / 2, y, { align: 'center' });
      }
    } else {
      doc.text(`TOTAL: NPR ${totalAfter.toLocaleString()}`, pw - m, y, { align: 'right' });
    }
    y += 10;

    // Notes
    if (d.beforeNotes || d.afterNotes) {
      doc.setFontSize(8);
      doc.setTextColor(100);
      if (d.beforeNotes) {
        doc.text(`Before Trip Notes: ${d.beforeNotes}`, m, y);
        y += 5;
      }
      if (d.afterNotes) {
        doc.text(`After Trip Notes: ${d.afterNotes}`, m, y);
        y += 5;
      }
    }

    // Footer
    y += 3;
    doc.setDrawColor(200);
    doc.line(m, y, pw - m, y);
    y += 5;
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text('Generated by A.S. Mobility Pvt. Ltd. Inspection System', pw / 2, y, { align: 'center' });

    doc.save(`Damage-Invoice-${d.invoiceNumber}.pdf`);
    toast.success('Invoice downloaded!');
    setShowDamageInvoice(false);
  };

  // Save combined invoice edits only
  const saveCombinedInvoiceEditsOnly = async () => {
    if (!damageInvoiceData) return;
    try {
      await saveCombinedInvoiceItems(damageInvoiceData);
      toast.success('Changes saved!');
      await fetchData();
      setShowDamageInvoice(false);
    } catch (err: any) {
      console.error('Failed to save:', err);
      toast.error('Failed to save: ' + (err?.message || 'Unknown error'));
    }
  };

  // Download Before Trip Condition Report PDF
  const downloadBeforeTripReport = async (inspection: any) => {
    if (!inspection) return;

    // Fetch dynamic company settings
    let companyName = 'A.S. MOBILITY PVT. LTD.';
    let companyTagline = 'DRIVE | RENT | TRUST';
    let companyAddress = 'Banasthali, Kathmandu-15, Nepal';
    let companyPhone = '+977 970-452-0781';
    let companyEmail = 'info@asselfdrive.com';
    let companyWebsite = 'www.asselfdrive.com';
    try {
      const { data: settings } = await supabase.from('app_settings').select('*').in('key', ['company_name', 'company_tagline', 'company_address', 'company_phone', 'company_email', 'company_website']);
      if (settings) {
        settings.forEach((s: any) => {
          if (s.key === 'company_name' && s.value) companyName = s.value;
          if (s.key === 'company_tagline' && s.value) companyTagline = s.value;
          if (s.key === 'company_address' && s.value) companyAddress = s.value;
          if (s.key === 'company_phone' && s.value) companyPhone = s.value;
          if (s.key === 'company_email' && s.value) companyEmail = s.value;
          if (s.key === 'company_website' && s.value) companyWebsite = s.value;
        });
      }
    } catch {}

    // Fetch customer and booking details
    let customerName = '';
    let customerPhone = '';
    let customerEmail = '';
    let bookingCode = '';
    let pickupDate = '';
    let returnDate = '';
    
    if (inspection.booking_id) {
      try {
        const { data: booking } = await supabase
          .from('bookings')
          .select('customer_name, customer_phone, customer_email, booking_id, pickup_date, return_date')
          .eq('id', inspection.booking_id)
          .maybeSingle();
        if (booking) {
          customerName = booking.customer_name || '';
          customerPhone = booking.customer_phone || '';
          customerEmail = booking.customer_email || '';
          bookingCode = booking.booking_id || '';
          pickupDate = booking.pickup_date ? new Date(booking.pickup_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
          returnDate = booking.return_date ? new Date(booking.return_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';
        }
      } catch (err) {
        console.log('Could not fetch booking details:', err);
      }
    }

    const vehicleName = getVehicleName(inspection.vehicle_id);
    const vehicleNumber = getVehicleNumber(inspection.vehicle_id);
    const items = inspection.inspection_items || [];
    const inspectionDate = new Date(inspection.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    // Generate PDF with A4 dimensions
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pw = 210;
    const ph = 297;
    const m = 15;
    let y = 15;

    // === HEADER WITH DYNAMIC COMPANY INFO ===
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(31, 118, 104);
    doc.text(companyName, pw / 2, y, { align: 'center' });
    y += 6;
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(31, 118, 104);
    doc.text(companyTagline, pw / 2, y, { align: 'center' });
    y += 5;
    
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(companyAddress, pw / 2, y, { align: 'center' });
    y += 4;
    doc.text(`Phone: ${companyPhone} | Email: ${companyEmail}`, pw / 2, y, { align: 'center' });
    y += 4;
    doc.text(`Website: ${companyWebsite}`, pw / 2, y, { align: 'center' });
    y += 6;

    // Divider line
    doc.setDrawColor(31, 118, 104);
    doc.setLineWidth(0.8);
    doc.line(m, y, pw - m, y);
    y += 10;

    // === TITLE ===
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 30, 30);
    doc.text('VEHICLE CONDITION REPORT', pw / 2, y, { align: 'center' });
    y += 6;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(31, 118, 104);
    doc.text('( Before Trip Inspection )', pw / 2, y, { align: 'center' });
    y += 10;

    // === RENTAL DETAILS BOX ===
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(m, y, pw - m * 2, 35, 3, 3, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, y, pw - m * 2, 35, 3, 3, 'S');

    const leftCol = m + 5;
    const rightCol = pw / 2 + 5;
    let boxY = y + 7;

    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text('Booking Reference:', leftCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(bookingCode || 'N/A', leftCol + 35, boxY);
    
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Inspection Date:', rightCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(inspectionDate, rightCol + 32, boxY);
    
    boxY += 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Customer Name:', leftCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(customerName || 'N/A', leftCol + 35, boxY);
    
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Phone:', rightCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(customerPhone || 'N/A', rightCol + 32, boxY);

    boxY += 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Vehicle:', leftCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(vehicleName, leftCol + 35, boxY);
    
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Plate No:', rightCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(vehicleNumber || 'N/A', rightCol + 32, boxY);

    boxY += 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text('Rental Period:', leftCol, boxY);
    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(`${pickupDate || 'N/A'} - ${returnDate || 'N/A'}`, leftCol + 35, boxY);

    y += 42;

    // === VEHICLE CONDITION TABLE ===
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30);
    doc.text('Vehicle Parts Condition', m, y);
    y += 6;

    // Table header
    doc.setFillColor(31, 118, 104);
    doc.rect(m, y, pw - m * 2, 8, 'F');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255);
    doc.text('S.N', m + 4, y + 5.5);
    doc.text('Part / Component', m + 16, y + 5.5);
    doc.text('Condition', m + 85, y + 5.5);
    doc.text('Remarks', m + 120, y + 5.5);
    y += 10;

    // Table rows
    doc.setFont('helvetica', 'normal');
    items.forEach((item: any, idx: number) => {
      if (y > ph - 60) {
        doc.addPage();
        y = 25;
      }

      const rowH = 7;
      const isEven = idx % 2 === 0;
      if (isEven) {
        doc.setFillColor(249, 250, 251);
        doc.rect(m, y - 1, pw - m * 2, rowH, 'F');
      }

      doc.setFontSize(8);
      doc.setTextColor(60);
      doc.text(`${idx + 1}`, m + 4, y + 4);
      doc.text(item.part_name || 'Unknown', m + 16, y + 4);
      
      // Condition with color coding
      const condition = item.condition || 'good';
      if (condition === 'good') {
        doc.setTextColor(16, 185, 129);
      } else if (condition === 'minor_damage') {
        doc.setTextColor(245, 158, 11);
      } else if (condition === 'major_damage') {
        doc.setTextColor(239, 68, 68);
      } else {
        doc.setTextColor(107, 114, 128);
      }
      doc.setFont('helvetica', 'bold');
      doc.text(conditionLabel(condition), m + 85, y + 4);
      
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100);
      const desc = (item.damage_description || '-').slice(0, 40);
      doc.text(desc, m + 120, y + 4);

      y += rowH;
    });

    // Table bottom border
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(m, y, pw - m, y);
    y += 10;

    // === OVERALL CONDITION SUMMARY ===
    const goodCount = items.filter((i: any) => i.condition === 'good').length;
    const minorCount = items.filter((i: any) => i.condition === 'minor_damage').length;
    const majorCount = items.filter((i: any) => i.condition === 'major_damage').length;
    const missingCount = items.filter((i: any) => i.condition === 'missing').length;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(m, y, pw - m * 2, 18, 2, 2, 'F');
    
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30);
    doc.text('Summary:', m + 5, y + 7);
    
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(16, 185, 129);
    doc.text(`Good: ${goodCount}`, m + 30, y + 7);
    doc.setTextColor(245, 158, 11);
    doc.text(`Minor Issues: ${minorCount}`, m + 55, y + 7);
    doc.setTextColor(239, 68, 68);
    doc.text(`Major Issues: ${majorCount}`, m + 90, y + 7);
    doc.setTextColor(107, 114, 128);
    doc.text(`Missing: ${missingCount}`, m + 125, y + 7);

    doc.setTextColor(30);
    doc.setFont('helvetica', 'bold');
    doc.text(`Overall Status: ${inspection.overall_condition === 'good' ? 'VEHICLE IN GOOD CONDITION' : 'ISSUES NOTED'}`, m + 5, y + 13);

    y += 25;

    // === NOTES SECTION ===
    if (inspection.notes) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30);
      doc.text('Additional Notes:', m, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80);
      doc.setFontSize(8);
      const noteLines = doc.splitTextToSize(inspection.notes, pw - m * 2);
      doc.text(noteLines, m, y);
      y += noteLines.length * 4 + 8;
    }

    // === SIGNATURE SECTION ===
    if (y > ph - 55) {
      doc.addPage();
      y = 25;
    }

    y = Math.max(y, ph - 55);
    
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(m, y, pw - m, y);
    y += 8;

    // Two signature boxes
    const sigBoxW = (pw - m * 2 - 20) / 2;
    
    // Customer Signature
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text("Customer's Signature", m, y);
    doc.setDrawColor(180);
    doc.line(m, y + 18, m + sigBoxW, y + 18);
    doc.setFontSize(7);
    doc.text('Name: ________________________________', m, y + 25);
    doc.text('Date: _________________________________', m, y + 31);

    // Company Authorization
    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Authorized by ${companyName}`, pw - m - sigBoxW, y);
    doc.line(pw - m - sigBoxW, y + 18, pw - m, y + 18);
    doc.setFontSize(7);
    doc.text('Name: ________________________________', pw - m - sigBoxW, y + 25);
    doc.text('Date: _________________________________', pw - m - sigBoxW, y + 31);

    y += 40;

    // === FOOTER ===
    doc.setFontSize(7);
    doc.setTextColor(150);
    doc.text('This document certifies the vehicle condition at the time of handover.', pw / 2, y, { align: 'center' });
    y += 4;
    doc.text('Both parties acknowledge the recorded condition above.', pw / 2, y, { align: 'center' });
    y += 6;
    doc.setTextColor(31, 118, 104);
    doc.setFont('helvetica', 'bold');
    doc.text(`${companyName} - Your Trusted Self-Drive Partner`, pw / 2, y, { align: 'center' });

    // Save PDF
    doc.save(`Before-Trip-Report-${bookingCode || vehicleNumber || 'vehicle'}.pdf`);
    toast.success('Before Trip Condition Report downloaded!');
  };

  if (selectedInspection) {
    const insp = selectedInspection;
    const { before: beforeInsp, after: afterInsp } = getBothInspections(insp);
    const hasBothInspections = !!(beforeInsp && afterInsp);
    const combinedParts = getCombinedParts(beforeInsp, afterInsp);
    const damagedParts = combinedParts.filter(p => 
      (p.beforeCondition && p.beforeCondition !== 'good') || 
      (p.afterCondition && p.afterCondition !== 'good')
    );
    const beforeTotal = combinedParts.reduce((sum, p) => sum + (p.beforeCost || 0), 0);
    const afterTotal = combinedParts.reduce((sum, p) => sum + (p.afterCost || 0), 0);
    const newDamageTotal = afterTotal - beforeTotal;

    return (
      <div className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => setSelectedInspection(null)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-bold uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-200">
            <span className="material-symbols-outlined text-[14px] sm:text-[16px]">west</span> <span className="hidden sm:inline">Back</span>
          </button>
          <div className="flex gap-2">
            {beforeInsp && <span className="rounded-full px-2 py-1 text-[10px] font-semibold bg-blue-100 text-blue-700">Before ✓</span>}
            {afterInsp && <span className="rounded-full px-2 py-1 text-[10px] font-semibold bg-amber-100 text-amber-700">After ✓</span>}
          </div>
        </header>

        <div className={`${panel} p-4 sm:p-5`}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div className="rounded-xl border border-slate-200 bg-white/70 px-2 py-2 dark:border-white/10 dark:bg-slate-900/40">
              <p className="text-[9px] font-bold uppercase text-slate-500">Vehicle</p>
              <p className="mt-1 text-xs font-semibold dark:text-white truncate">{getVehicleName(insp.vehicle_id)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/70 px-2 py-2 dark:border-white/10 dark:bg-slate-900/40">
              <p className="text-[9px] font-bold uppercase text-slate-500">Inspections</p>
              <p className="mt-1 text-xs font-semibold dark:text-white">{hasBothInspections ? 'Both' : (beforeInsp ? 'Before' : 'After')}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/70 px-2 py-2 dark:border-white/10 dark:bg-slate-900/40">
              <p className="text-[9px] font-bold uppercase text-slate-500">Issues</p>
              <p className="mt-1 text-xs font-semibold dark:text-white">{damagedParts.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white/70 px-2 py-2 dark:border-white/10 dark:bg-slate-900/40">
              <p className="text-[9px] font-bold uppercase text-slate-500">Status</p>
              {damagedParts.length > 0 ? (
                <select value={(afterInsp || beforeInsp)?.overall_condition === 'resolved' ? 'completed' : ((afterInsp || beforeInsp)?.overall_condition || 'pending')}
                  onChange={async (e) => {
                    const ns = e.target.value; const db = ns === 'completed' ? 'resolved' : ns; const t = afterInsp || beforeInsp;
                    await supabase.from('vehicle_inspections').update({ overall_condition: db }).eq('id', t.id);
                    if (ns === 'completed') { await supabase.from('vehicles').update({ status: 'available' }).eq('id', t.vehicle_id); toast.success('Done'); }
                    await fetchData(); const { data: r } = await supabase.from('vehicle_inspections').select('*, inspection_items(*)').eq('id', insp.id).single();
                    if (r) setSelectedInspection(r);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-1 py-1 text-xs font-semibold outline-none cursor-pointer dark:border-white/10 dark:bg-white/5 dark:text-white">
                  <option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option>
                </select>
              ) : (<p className="mt-1 text-xs font-semibold text-emerald-600">✓ OK</p>)}
            </div>
          </div>

          {/* Customer Details Section */}
          {customerDetails && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white p-3 dark:border-white/10 dark:bg-gradient-to-r dark:from-slate-800/50 dark:to-slate-900/30">
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-[16px] text-[#1f7668]">person</span>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Customer Details</h4>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Name</p>
                  <p className="text-xs font-semibold dark:text-white mt-0.5">{customerDetails.customerName || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Phone</p>
                  <p className="text-xs font-semibold dark:text-white mt-0.5">
                    {customerDetails.customerPhone ? (
                      <a href={`tel:${customerDetails.customerPhone}`} className="text-[#1f7668] hover:underline">
                        {customerDetails.customerPhone}
                      </a>
                    ) : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Email</p>
                  <p className="text-xs font-semibold dark:text-white mt-0.5 truncate">
                    {customerDetails.customerEmail ? (
                      <a href={`mailto:${customerDetails.customerEmail}`} className="text-[#1f7668] hover:underline">
                        {customerDetails.customerEmail}
                      </a>
                    ) : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-slate-400">Booking Ref</p>
                  <p className="text-xs font-semibold dark:text-white mt-0.5 font-mono">{customerDetails.bookingCode || 'N/A'}</p>
                </div>
              </div>
            </div>
          )}

          {damagedParts.length > 0 && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-2.5 dark:border-rose-500/30 dark:bg-rose-500/10">
              <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">⚠ {damagedParts.length} damaged {hasBothInspections && newDamageTotal > 0 && `— New: NPR ${newDamageTotal.toLocaleString()}`}</p>
            </div>
          )}
          {damagedParts.length === 0 && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">✓ All good</p>
            </div>
          )}

          <h3 className="text-xs sm:text-sm font-extrabold mb-3 dark:text-white">{hasBothInspections ? 'Before & After Comparison' : 'Damage Details'}</h3>
          {damagedParts.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No damaged parts.</p>
          ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-xs min-w-[550px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-slate-500">Part</th>
                  {hasBothInspections ? (
                    <>
                      <th className="px-2 py-2 text-center text-[10px] font-bold text-blue-600">Before</th>
                      <th className="px-2 py-2 text-center text-[10px] font-bold text-amber-600">After</th>
                      <th className="px-2 py-2 text-center text-[10px] font-bold text-slate-500">Change</th>
                    </>
                  ) : (
                    <th className="px-2 py-2 text-left text-[10px] font-bold text-slate-500">Condition</th>
                  )}
                  <th className="px-2 py-2 text-left text-[10px] font-bold text-slate-500">Notes</th>
                  <th className="px-2 py-2 text-right text-[10px] font-bold text-slate-500">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {damagedParts.map((part: any, idx: number) => {
                  const worsened = hasBothInspections && part.beforeCondition === 'good' && part.afterCondition !== 'good';
                  const improved = hasBothInspections && part.beforeCondition !== 'good' && part.afterCondition === 'good';
                  return (
                    <tr key={idx} className={worsened ? 'bg-rose-50/50 dark:bg-rose-500/5' : (improved ? 'bg-emerald-50/50 dark:bg-emerald-500/5' : '')}>
                      <td className="px-2 py-2 font-medium dark:text-slate-200">{part.partName}</td>
                      {hasBothInspections ? (
                        <>
                          <td className="px-2 py-2 text-center"><span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${conditionColor(part.beforeCondition || 'good')}`}>{conditionLabel(part.beforeCondition || 'good')}</span></td>
                          <td className="px-2 py-2 text-center"><span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${conditionColor(part.afterCondition || 'good')}`}>{conditionLabel(part.afterCondition || 'good')}</span></td>
                          <td className="px-2 py-2 text-center">{worsened && <span className="text-[9px] font-bold text-rose-600">⬇ WORSE</span>}{improved && <span className="text-[9px] font-bold text-emerald-600">⬆ FIXED</span>}{!worsened && !improved && <span className="text-slate-400">—</span>}</td>
                        </>
                      ) : (
                        <td className="px-2 py-2"><span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${conditionColor(part.afterCondition || part.beforeCondition || 'good')}`}>{conditionLabel(part.afterCondition || part.beforeCondition || 'good')}</span></td>
                      )}
                      <td className="px-2 py-2 text-[10px] text-slate-500 dark:text-slate-400 max-w-[100px] truncate">{part.afterDescription || part.beforeDescription || '-'}</td>
                      <td className="px-2 py-2 text-right font-semibold dark:text-slate-200 whitespace-nowrap">
                        {hasBothInspections ? (<div className="text-[9px]"><div className="text-blue-600">B:{(part.beforeCost||0).toLocaleString()}</div><div className="text-amber-600">A:{(part.afterCost||0).toLocaleString()}</div></div>) : `NPR ${(part.afterCost || part.beforeCost || 0).toLocaleString()}`}
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-slate-300 dark:border-white/20 font-bold bg-slate-50 dark:bg-white/5">
                  <td colSpan={hasBothInspections ? 5 : 4} className="px-2 py-2 text-right text-xs dark:text-white">{hasBothInspections ? 'Totals:' : 'Total:'}</td>
                  <td className="px-2 py-2 text-right text-xs whitespace-nowrap">
                    {hasBothInspections ? (<div><div className="text-blue-700">B: NPR {beforeTotal.toLocaleString()}</div><div className="text-amber-700">A: NPR {afterTotal.toLocaleString()}</div>{newDamageTotal > 0 && <div className="text-rose-700 border-t mt-1 pt-1">New: NPR {newDamageTotal.toLocaleString()}</div>}</div>) : <span className="text-rose-700">NPR {afterTotal.toLocaleString()}</span>}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          )}

          {damagedParts.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {beforeInsp && (
                <button onClick={() => downloadBeforeTripReport(beforeInsp)} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                  <span className="material-symbols-outlined text-[16px]">description</span>
                  Before Trip Report
                </button>
              )}
              <button onClick={() => generateCombinedDamageInvoice(beforeInsp, afterInsp)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700">
                <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                {hasBothInspections ? 'Combined Invoice' : 'Generate Invoice'}
              </button>
            </div>
          )}

          {damagedParts.length === 0 && beforeInsp && (
            <div className="mt-4">
              <button onClick={() => downloadBeforeTripReport(beforeInsp)} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                <span className="material-symbols-outlined text-[16px]">description</span>
                Before Trip Report
              </button>
            </div>
          )}
        </div>

        {/* Combined Damage Invoice Modal */}
        {showDamageInvoice && damageInvoiceData && (
          <div className="fixed inset-0 z-[9999] overflow-auto bg-black/50 backdrop-blur-sm p-2 sm:p-4 flex items-start justify-center">
            <div className="w-full max-w-3xl bg-white dark:bg-[#1a2228] rounded-2xl shadow-2xl overflow-hidden mt-4 sm:mt-8">
              <div className="bg-[#1f7668] px-4 py-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-white">{damageInvoiceData.hasBoth ? 'Combined Damage Invoice' : 'Damage Invoice'}</h3>
                <button onClick={() => setShowDamageInvoice(false)} className="text-white/80 hover:text-white"><span className="material-symbols-outlined">close</span></button>
              </div>
              <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Invoice #</label><input className={inp} value={damageInvoiceData.invoiceNumber} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, invoiceNumber: e.target.value})} /></div>
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Date</label><input className={inp} value={damageInvoiceData.date} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, date: e.target.value})} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Customer</label><input className={inp} value={damageInvoiceData.customerName} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, customerName: e.target.value})} /></div>
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Phone</label><input className={inp} value={damageInvoiceData.customerPhone} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, customerPhone: e.target.value})} /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Vehicle</label><input className={inp} value={damageInvoiceData.vehicleName} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, vehicleName: e.target.value})} /></div>
                  <div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Plate No</label><input className={inp} value={damageInvoiceData.vehicleNumber} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, vehicleNumber: e.target.value})} /></div>
                </div>
                
                <h4 className="text-sm font-bold mt-4 dark:text-white">{damageInvoiceData.hasBoth ? 'Before & After Damage Items' : 'Damage Items'}</h4>
                <div className="space-y-2">
                  {damageInvoiceData.items.map((item: any, idx: number) => (
                    <div key={idx} className="border border-slate-200 dark:border-white/10 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <input className={`${inp} flex-1 font-semibold`} value={item.partName} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], partName: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Part Name" />
                        <button onClick={() => { const items = damageInvoiceData.items.filter((_: any, i: number) => i !== idx); setDamageInvoiceData({...damageInvoiceData, items}); }} className="ml-2 text-rose-500 p-1"><span className="material-symbols-outlined text-[16px]">close</span></button>
                      </div>
                      {damageInvoiceData.hasBoth ? (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="border-l-4 border-blue-400 pl-2">
                            <p className="text-[10px] font-bold text-blue-600 mb-1">BEFORE TRIP</p>
                            <select className={`${inp} mb-1`} value={item.beforeCondition} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], beforeCondition: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }}>
                              <option value="Good">Good</option><option value="Minor Damage">Minor</option><option value="Major Damage">Major</option><option value="Missing">Missing</option>
                            </select>
                            <input className={`${inp} mb-1`} value={item.beforeDescription} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], beforeDescription: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Notes" />
                            <input type="number" className={inp} value={item.beforeCost} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], beforeCost: Number(e.target.value)}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Cost" />
                          </div>
                          <div className="border-l-4 border-amber-400 pl-2">
                            <p className="text-[10px] font-bold text-amber-600 mb-1">AFTER TRIP</p>
                            <select className={`${inp} mb-1`} value={item.afterCondition} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterCondition: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }}>
                              <option value="Good">Good</option><option value="Minor Damage">Minor</option><option value="Major Damage">Major</option><option value="Missing">Missing</option>
                            </select>
                            <input className={`${inp} mb-1`} value={item.afterDescription} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterDescription: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Notes" />
                            <input type="number" className={inp} value={item.afterCost} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterCost: Number(e.target.value)}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Cost" />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <select className={inp} value={item.afterCondition || item.beforeCondition} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterCondition: e.target.value, beforeCondition: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }}>
                            <option value="Good">Good</option><option value="Minor Damage">Minor</option><option value="Major Damage">Major</option><option value="Missing">Missing</option>
                          </select>
                          <input className={inp} value={item.afterDescription || item.beforeDescription} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterDescription: e.target.value}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Notes" />
                          <input type="number" className={inp} value={item.afterCost || item.beforeCost} onChange={(e) => { const items = [...damageInvoiceData.items]; items[idx] = {...items[idx], afterCost: Number(e.target.value)}; setDamageInvoiceData({...damageInvoiceData, items}); }} placeholder="Cost" />
                        </div>
                      )}
                    </div>
                  ))}
                  <button onClick={() => setDamageInvoiceData({...damageInvoiceData, items: [...damageInvoiceData.items, {partName:'', beforeCondition:'Good', afterCondition:'Good', beforeDescription:'', afterDescription:'', beforeCost:0, afterCost:0}]})} className="text-xs font-semibold text-[#1f7668]">+ Add Item</button>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10">
                  {damageInvoiceData.hasBoth ? (
                    <div className="text-sm font-bold dark:text-white">
                      <span className="text-blue-600">Before: NPR {damageInvoiceData.items.reduce((s: number, it: any) => s + (it.beforeCost || 0), 0).toLocaleString()}</span>
                      <span className="mx-2">|</span>
                      <span className="text-amber-600">After: NPR {damageInvoiceData.items.reduce((s: number, it: any) => s + (it.afterCost || 0), 0).toLocaleString()}</span>
                    </div>
                  ) : (
                    <p className="text-sm font-bold dark:text-white">Total: NPR {damageInvoiceData.items.reduce((s: number, it: any) => s + (it.afterCost || it.beforeCost || 0), 0).toLocaleString()}</p>
                  )}
                </div>

                {damageInvoiceData.hasBoth && (
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="text-xs font-semibold text-blue-600">Before Notes</label><textarea className={inp} rows={2} value={damageInvoiceData.beforeNotes} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, beforeNotes: e.target.value})} /></div>
                    <div><label className="text-xs font-semibold text-amber-600">After Notes</label><textarea className={inp} rows={2} value={damageInvoiceData.afterNotes} onChange={(e) => setDamageInvoiceData({...damageInvoiceData, afterNotes: e.target.value})} /></div>
                  </div>
                )}
              </div>
              <div className="px-4 py-3 bg-slate-50 dark:bg-white/5 border-t dark:border-white/10 flex flex-wrap gap-2 justify-end">
                <button onClick={() => setShowDamageInvoice(false)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-white/10 dark:text-slate-200">Cancel</button>
                <button onClick={saveCombinedInvoiceEditsOnly} className="rounded-xl bg-[#1f7668] px-3 py-2 text-xs font-semibold text-white hover:bg-[#185f54] inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">save</span> Save
                </button>
                <button onClick={downloadCombinedDamageInvoicePDF} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">download</span> Download PDF
                </button>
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
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Quality</p>
          <h2 className="text-lg sm:text-[20px] font-extrabold tracking-[-0.02em]">Inspection History</h2>
        </div>
      </header>

      <div className={`${panel} p-3 sm:p-4 md:p-5`}>
        <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:gap-3">
          <input
            placeholder="Search by vehicle..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={inp + ' w-full sm:w-56'}
          />
          <select value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)} className={inp + ' w-full sm:w-48'}>
            <option value="">All Vehicles</option>
            {vehicles.map((v: any) => (
              <option key={v.id} value={v.id}>{v.brand} {v.name} {v.vehicle_number ? `(${v.vehicle_number})` : ''}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center"><div className="h-8 w-8 border-[3px] border-[#1f7668] border-t-transparent rounded-full animate-spin mx-auto" /></div>
        ) : filtered.length === 0 ? (
          <div className="p-6 sm:p-8 text-center text-xs sm:text-sm text-slate-400">
            {inspections.length === 0 ? 'No inspections recorded yet. Use the Inspection feature in Booking Details to create one.' : 'No inspections match your search.'}
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="block sm:hidden space-y-3">
              {filtered.map((insp: any) => {
                const items = insp.inspection_items || [];
                const damaged = items.filter((it: any) => it.condition !== 'good');
                const currentStatus = insp.overall_condition || 'good';
                return (
                  <div key={insp.id} onClick={() => setSelectedInspection(insp)} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5 cursor-pointer active:bg-slate-50 dark:active:bg-white/10">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm dark:text-white truncate">{getVehicleName(insp.vehicle_id)}</p>
                        <p className="text-[10px] text-slate-500">{getVehicleNumber(insp.vehicle_id)}</p>
                      </div>
                      <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${insp.inspection_type === 'before_trip' ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'}`}>
                        {insp.inspection_type === 'before_trip' ? 'Before' : 'After'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">{new Date(insp.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      <div className="flex items-center gap-2">
                        {damaged.length > 0 && currentStatus !== 'resolved' ? (
                          <span className="font-semibold text-rose-600">{damaged.length} issue(s)</span>
                        ) : damaged.length > 0 && currentStatus === 'resolved' ? (
                          <span className="text-slate-500 font-semibold">{damaged.length} (fixed)</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">All Clear</span>
                        )}
                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${conditionColor(currentStatus)}`}>
                          {conditionLabel(currentStatus)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-white/5">
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Vehicle</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Type</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Date</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Condition</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Issues</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                    <th className="px-3 md:px-4 py-3 text-left text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filtered.map((insp: any) => {
                    const items = insp.inspection_items || [];
                    const damaged = items.filter((it: any) => it.condition !== 'good');
                    const currentStatus = insp.overall_condition || 'good';
                    return (
                      <tr key={insp.id} className="hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer" onClick={() => setSelectedInspection(insp)}>
                        <td className="px-3 md:px-4 py-3">
                          <p className="font-semibold dark:text-white">{getVehicleName(insp.vehicle_id)}</p>
                          <p className="text-xs text-slate-500">{getVehicleNumber(insp.vehicle_id)}</p>
                        </td>
                        <td className="px-3 md:px-4 py-3">
                          <span className={`rounded-full px-2 md:px-2.5 py-1 text-[10px] md:text-xs font-semibold ${insp.inspection_type === 'before_trip' ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'}`}>
                            {insp.inspection_type === 'before_trip' ? 'Before Trip' : 'After Trip'}
                          </span>
                        </td>
                        <td className="px-3 md:px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {new Date(insp.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-3 md:px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] md:text-[11px] font-semibold capitalize ${conditionColor(currentStatus)}`}>
                            {conditionLabel(currentStatus)}
                          </span>
                        </td>
                        <td className="px-3 md:px-4 py-3">
                          {damaged.length > 0 && currentStatus !== 'resolved' ? (
                            <span className="text-xs font-semibold text-rose-600">{damaged.length} issue(s)</span>
                          ) : damaged.length > 0 && currentStatus === 'resolved' ? (
                            <span className="text-xs text-slate-500 font-semibold">{damaged.length} (fixed)</span>
                          ) : (
                            <span className="text-xs text-emerald-600 font-semibold">All Clear</span>
                          )}
                        </td>
                        <td className="px-3 md:px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          {damaged.length > 0 ? (
                            <select
                              value={currentStatus === 'resolved' ? 'completed' : (currentStatus === 'good' ? 'pending' : currentStatus)}
                              onChange={async (e) => {
                                const newStatus = e.target.value;
                                const dbCondition = newStatus === 'completed' ? 'resolved' : newStatus;
                                await supabase.from('vehicle_inspections').update({ overall_condition: dbCondition }).eq('id', insp.id);
                                if (newStatus === 'completed') {
                                  await supabase.from('vehicles').update({ status: 'available' }).eq('id', insp.vehicle_id);
                                  toast.success('Status updated to Completed — vehicle is now available');
                                } else {
                                  await supabase.from('vehicles').update({ status: 'maintenance' }).eq('id', insp.vehicle_id);
                                  toast.success('Status updated — vehicle remains unavailable');
                                }
                                fetchData();
                              }}
                              className={`rounded-full px-2 md:px-2.5 py-1 text-[10px] md:text-[11px] font-semibold border-0 outline-none cursor-pointer ${
                                currentStatus === 'resolved' ? 'bg-emerald-100 text-emerald-700' :
                                currentStatus === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                                'bg-amber-100 text-amber-700'
                              }`}
                            >
                              <option value="pending">Pending</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                            </select>
                          ) : (
                            <span className="rounded-full px-2 md:px-2.5 py-1 text-[10px] md:text-[11px] font-semibold bg-emerald-100 text-emerald-700">✓ No Issues</span>
                          )}
                        </td>
                        <td className="px-3 md:px-4 py-3">
                          <button className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-[#1f7668] hover:bg-[#1f7668]/10 dark:border-white/10">
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
