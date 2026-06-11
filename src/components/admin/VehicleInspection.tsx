'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { jsPDF } from 'jspdf';

const panel = 'rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20 dark:border-white/10 dark:bg-white/5 dark:text-white';

const FUEL_LEVELS = ['full', '3/4', '1/2', '1/4', 'empty'];
const CONDITIONS = [
  { value: 'good', label: 'Good', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' },
  { value: 'minor_damage', label: 'Minor Damage', color: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
  { value: 'major_damage', label: 'Major Damage', color: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' },
  { value: 'missing', label: 'Missing', color: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300' },
];

const CATEGORIES = ['exterior', 'interior', 'documents'];

const DEFAULT_PARTS = [
  { id: '1', part_name: 'Front Bumper', part_category: 'exterior', default_cost: 15000 },
  { id: '2', part_name: 'Rear Bumper', part_category: 'exterior', default_cost: 15000 },
  { id: '3', part_name: 'Hood/Bonnet', part_category: 'exterior', default_cost: 20000 },
  { id: '4', part_name: 'Front Left Fender', part_category: 'exterior', default_cost: 12000 },
  { id: '5', part_name: 'Front Right Fender', part_category: 'exterior', default_cost: 12000 },
  { id: '6', part_name: 'Front Left Door', part_category: 'exterior', default_cost: 25000 },
  { id: '7', part_name: 'Front Right Door', part_category: 'exterior', default_cost: 25000 },
  { id: '8', part_name: 'Rear Left Door', part_category: 'exterior', default_cost: 25000 },
  { id: '9', part_name: 'Rear Right Door', part_category: 'exterior', default_cost: 25000 },
  { id: '10', part_name: 'Front Windshield', part_category: 'exterior', default_cost: 25000 },
  { id: '11', part_name: 'Rear Windshield', part_category: 'exterior', default_cost: 20000 },
  { id: '12', part_name: 'Left Side Mirror', part_category: 'exterior', default_cost: 8000 },
  { id: '13', part_name: 'Right Side Mirror', part_category: 'exterior', default_cost: 8000 },
  { id: '14', part_name: 'Front Left Headlight', part_category: 'exterior', default_cost: 15000 },
  { id: '15', part_name: 'Front Right Headlight', part_category: 'exterior', default_cost: 15000 },
  { id: '16', part_name: 'Rear Left Taillight', part_category: 'exterior', default_cost: 8000 },
  { id: '17', part_name: 'Rear Right Taillight', part_category: 'exterior', default_cost: 8000 },
  { id: '18', part_name: 'Front Left Wheel', part_category: 'exterior', default_cost: 12000 },
  { id: '19', part_name: 'Front Right Wheel', part_category: 'exterior', default_cost: 12000 },
  { id: '20', part_name: 'Rear Left Wheel', part_category: 'exterior', default_cost: 12000 },
  { id: '21', part_name: 'Rear Right Wheel', part_category: 'exterior', default_cost: 12000 },
  { id: '22', part_name: 'Dashboard', part_category: 'interior', default_cost: 20000 },
  { id: '23', part_name: 'Steering Wheel', part_category: 'interior', default_cost: 15000 },
  { id: '24', part_name: 'Driver Seat', part_category: 'interior', default_cost: 25000 },
  { id: '25', part_name: 'Passenger Seat', part_category: 'interior', default_cost: 25000 },
  { id: '26', part_name: 'Rear Seats', part_category: 'interior', default_cost: 30000 },
  { id: '27', part_name: 'Floor Mats', part_category: 'interior', default_cost: 3000 },
  { id: '28', part_name: 'Infotainment System', part_category: 'interior', default_cost: 35000 },
  { id: '29', part_name: 'AC Vents', part_category: 'interior', default_cost: 5000 },
  { id: '30', part_name: 'Rearview Mirror', part_category: 'interior', default_cost: 3000 },
  { id: '31', part_name: 'Registration Document', part_category: 'documents', default_cost: 5000 },
  { id: '32', part_name: 'Insurance Papers', part_category: 'documents', default_cost: 2000 },
  { id: '33', part_name: 'First Aid Kit', part_category: 'documents', default_cost: 1500 },
  { id: '34', part_name: 'Fire Extinguisher', part_category: 'documents', default_cost: 2000 },
  { id: '35', part_name: 'Jack & Tools', part_category: 'documents', default_cost: 5000 },
  { id: '36', part_name: 'Spare Tire', part_category: 'documents', default_cost: 8000 },
];

interface Part {
  id: string;
  part_name: string;
  part_category: string;
  default_cost: number;
}

interface PartCondition {
  condition: string;
  damage_description: string;
  repair_cost: number;
  before_condition?: string;
}

interface Booking {
  id: string;
  vehicle_id: string;
  booking_id?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  user_id?: string;
  vehicles?: {
    name: string;
    vehicle_number: string;
  };
  vehicle_name?: string;
  vehicle_number?: string;
  user_profiles?: {
    full_name: string;
    email: string;
    phone: string;
  };
}

interface VehicleInspectionProps {
  booking: Booking;
  inspectionType: 'before_trip' | 'after_trip';
  onComplete?: () => void;
  onCancel?: () => void;
  onAutoSave?: () => void; // Callback when auto-save happens
}

const getInitialConditions = (partsArray: Part[]) => {
  const initial: Record<string, PartCondition> = {};
  partsArray.forEach(p => {
    initial[p.id] = { condition: 'good', damage_description: '', repair_cost: p.default_cost || 0 };
  });
  return initial;
};

export default function VehicleInspection({ booking, inspectionType, onComplete, onCancel, onAutoSave }: VehicleInspectionProps) {
  const toast = useToast();
  const [parts, setParts] = useState<Part[]>(DEFAULT_PARTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeCategory, setActiveCategory] = useState('exterior');
  const [inspectionData, setInspectionData] = useState({
    fuel_level: 'full',
    odometer_reading: '',
    overall_condition: 'good',
    notes: '',
  });
  const [partConditions, setPartConditions] = useState<Record<string, PartCondition>>(() => getInitialConditions(DEFAULT_PARTS));
  const [beforeInspection, setBeforeInspection] = useState<any>(null);
  const [existingInspectionId, setExistingInspectionId] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isVisibleRef = useRef(true);

  // Track changes for auto-save
  const markChanged = useCallback(() => {
    setHasChanges(true);
  }, []);

  // Auto-save function
  const autoSave = useCallback(async () => {
    if (!hasChanges || saving) return;
    
    setSaving(true);
    try {
      if (existingInspectionId) {
        // Update existing inspection
        await supabase
          .from('vehicle_inspections')
          .update({
            fuel_level: inspectionData.fuel_level,
            odometer_reading: inspectionData.odometer_reading || null,
            overall_condition: inspectionData.overall_condition,
            notes: inspectionData.notes,
          })
          .eq('id', existingInspectionId);

        // Update inspection items
        for (const part of parts) {
          const cond = partConditions[part.id];
          if (!cond) continue;
          
          await supabase
            .from('inspection_items')
            .upsert({
              inspection_id: existingInspectionId,
              part_id: part.id,
              part_name: part.part_name,
              condition: cond.condition || 'good',
              damage_description: cond.damage_description || null,
              repair_cost: cond.condition !== 'good' ? (cond.repair_cost || part.default_cost) : 0,
            }, { onConflict: 'inspection_id,part_id', ignoreDuplicates: false });
        }
        
        console.log(`Auto-saved ${inspectionType} inspection`);
      } else {
        // Create new inspection
        const { data: inspection, error: inspError } = await supabase
          .from('vehicle_inspections')
          .insert({
            booking_id: booking.id,
            vehicle_id: booking.vehicle_id,
            inspection_type: inspectionType,
            fuel_level: inspectionData.fuel_level,
            odometer_reading: inspectionData.odometer_reading || null,
            overall_condition: inspectionData.overall_condition,
            notes: inspectionData.notes,
          })
          .select()
          .single();

        if (inspError) throw inspError;
        
        setExistingInspectionId(inspection.id);

        const items = parts.map(p => ({
          inspection_id: inspection.id,
          part_id: p.id,
          part_name: p.part_name,
          condition: partConditions[p.id]?.condition || 'good',
          damage_description: partConditions[p.id]?.damage_description || null,
          repair_cost: partConditions[p.id]?.condition !== 'good' ? (partConditions[p.id]?.repair_cost || p.default_cost) : 0,
        }));

        await supabase.from('inspection_items').insert(items);
        
        console.log(`Created new ${inspectionType} inspection with auto-save`);
      }
      
      setHasChanges(false);
      onAutoSave?.();
    } catch (err: any) {
      console.error('Auto-save error:', err);
    } finally {
      setSaving(false);
    }
  }, [hasChanges, saving, existingInspectionId, inspectionData, parts, partConditions, booking, inspectionType, onAutoSave]);

  // Auto-save when visibility changes (tab switch) using IntersectionObserver
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && hasChanges) {
        autoSave();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [autoSave, hasChanges]);

  // Debounced auto-save on changes (save after 3 seconds of inactivity)
  useEffect(() => {
    if (hasChanges && !loading) {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
      autoSaveTimeoutRef.current = setTimeout(() => {
        autoSave();
      }, 3000);
    }
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [hasChanges, autoSave, loading]);

  // Auto-save on unmount
  useEffect(() => {
    return () => {
      if (hasChanges) {
        // Sync auto-save on unmount
        autoSave();
      }
    };
  }, []);

  useEffect(() => {
    fetchPartsAndExistingInspection();
    if (inspectionType === 'after_trip') {
      fetchBeforeInspection();
    }
  }, [booking?.id, inspectionType]);

  const fetchPartsAndExistingInspection = async () => {
    setLoading(true);
    try {
      // Fetch parts
      const { data: partsData } = await supabase
        .from('vehicle_parts')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      
      const loadedParts = (partsData && partsData.length > 0) ? partsData : DEFAULT_PARTS;
      setParts(loadedParts);

      // Check for existing inspection of this type
      const { data: existingInsp } = await supabase
        .from('vehicle_inspections')
        .select('*, inspection_items(*)')
        .eq('booking_id', booking.id)
        .eq('inspection_type', inspectionType)
        .maybeSingle();

      if (existingInsp) {
        setExistingInspectionId(existingInsp.id);
        setInspectionData({
          fuel_level: existingInsp.fuel_level || 'full',
          odometer_reading: existingInsp.odometer_reading || '',
          overall_condition: existingInsp.overall_condition || 'good',
          notes: existingInsp.notes || '',
        });

        // Load existing part conditions
        const conditions: Record<string, PartCondition> = getInitialConditions(loadedParts);
        (existingInsp.inspection_items || []).forEach((item: any) => {
          conditions[item.part_id] = {
            condition: item.condition || 'good',
            damage_description: item.damage_description || '',
            repair_cost: item.repair_cost || 0,
          };
        });
        setPartConditions(conditions);
      } else {
        setPartConditions(getInitialConditions(loadedParts));
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setPartConditions(getInitialConditions(DEFAULT_PARTS));
    }
    setLoading(false);
  };

  const fetchBeforeInspection = async () => {
    const { data } = await supabase
      .from('vehicle_inspections')
      .select('*, inspection_items(*)')
      .eq('booking_id', booking.id)
      .eq('inspection_type', 'before_trip')
      .single();
    
    if (data) {
      setBeforeInspection(data);
      const conditions: Record<string, PartCondition> = {};
      (data.inspection_items || []).forEach((item: any) => {
        conditions[item.part_id] = {
          condition: item.condition,
          damage_description: item.damage_description || '',
          repair_cost: item.repair_cost || 0,
          before_condition: item.condition
        };
      });
      setPartConditions(prev => ({ ...prev, ...conditions }));
      setInspectionData(prev => ({
        ...prev,
        fuel_level: data.fuel_level || 'full',
        odometer_reading: data.odometer_reading || ''
      }));
    }
  };

  const partsByCategory = useMemo(() => {
    const grouped: Record<string, Part[]> = {};
    CATEGORIES.forEach(cat => { grouped[cat] = []; });
    parts.forEach(p => {
      if (grouped[p.part_category]) {
        grouped[p.part_category].push(p);
      }
    });
    return grouped;
  }, [parts]);

  const updatePartCondition = (partId: string, field: string, value: any) => {
    setPartConditions(prev => ({
      ...prev,
      [partId]: { ...prev[partId], [field]: value }
    }));
    markChanged();
  };

  const setAllPartsCondition = (condition: string) => {
    const updated: Record<string, PartCondition> = {};
    parts.forEach(p => {
      updated[p.id] = { ...partConditions[p.id], condition };
    });
    setPartConditions(updated);
    markChanged();
  };

  // Add custom part to the checklist
  const [showAddPart, setShowAddPart] = useState(false);
  const [newPart, setNewPart] = useState({ part_name: '', part_category: 'exterior', default_cost: '' });

  const handleAddPart = async () => {
    if (!newPart.part_name.trim()) { toast.warning('Part name is required'); return; }
    const partId = `custom-${Date.now()}`;
    const part: Part = {
      id: partId,
      part_name: newPart.part_name.trim(),
      part_category: newPart.part_category,
      default_cost: Number(newPart.default_cost) || 0,
    };

    // Save to database
    try {
      await supabase.from('vehicle_parts').insert({
        id: partId,
        part_name: part.part_name,
        part_category: part.part_category,
        default_cost: part.default_cost,
        sort_order: parts.length + 1,
        is_active: true,
      });
    } catch {}

    setParts(prev => [...prev, part]);
    setPartConditions(prev => ({ ...prev, [partId]: { condition: 'good', damage_description: '', repair_cost: part.default_cost } }));
    setNewPart({ part_name: '', part_category: 'exterior', default_cost: '' });
    setShowAddPart(false);
    toast.success(`"${part.part_name}" added to checklist`);
  };

  const handleDeletePart = async (partId: string) => {
    if (!confirm('Remove this part from the checklist?')) return;
    try {
      await supabase.from('vehicle_parts').update({ is_active: false }).eq('id', partId);
    } catch {}
    setParts(prev => prev.filter(p => p.id !== partId));
    toast.success('Part removed');
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      let inspectionId = existingInspectionId;

      if (existingInspectionId) {
        // Update existing inspection
        const { error: updateError } = await supabase
          .from('vehicle_inspections')
          .update({
            fuel_level: inspectionData.fuel_level,
            odometer_reading: inspectionData.odometer_reading || null,
            overall_condition: inspectionData.overall_condition,
            notes: inspectionData.notes,
          })
          .eq('id', existingInspectionId);

        if (updateError) throw updateError;

        // Delete old items and insert new ones
        await supabase.from('inspection_items').delete().eq('inspection_id', existingInspectionId);
        
        const items = parts.map(p => ({
          inspection_id: existingInspectionId,
          part_id: p.id,
          part_name: p.part_name,
          condition: partConditions[p.id]?.condition || 'good',
          damage_description: partConditions[p.id]?.damage_description || null,
          repair_cost: partConditions[p.id]?.condition !== 'good' ? (partConditions[p.id]?.repair_cost || p.default_cost) : 0,
        }));

        const { error: itemsError } = await supabase.from('inspection_items').insert(items);
        if (itemsError) throw itemsError;
        
        inspectionId = existingInspectionId;
      } else {
        // Create new inspection
        const { data: inspection, error: inspError } = await supabase
          .from('vehicle_inspections')
          .insert({
            booking_id: booking.id,
            vehicle_id: booking.vehicle_id,
            inspection_type: inspectionType,
            fuel_level: inspectionData.fuel_level,
            odometer_reading: inspectionData.odometer_reading || null,
            overall_condition: inspectionData.overall_condition,
            notes: inspectionData.notes,
          })
          .select()
          .single();

        if (inspError) throw inspError;
        inspectionId = inspection.id;

        const items = parts.map(p => ({
          inspection_id: inspection.id,
          part_id: p.id,
          part_name: p.part_name,
          condition: partConditions[p.id]?.condition || 'good',
          damage_description: partConditions[p.id]?.damage_description || null,
          repair_cost: partConditions[p.id]?.condition !== 'good' ? (partConditions[p.id]?.repair_cost || p.default_cost) : 0,
        }));

        const { error: itemsError } = await supabase.from('inspection_items').insert(items);
        if (itemsError) throw itemsError;
      }

      const newStatus = inspectionType === 'before_trip' ? 'before_done' : 'after_done';
      await supabase
        .from('bookings')
        .update({ inspection_status: newStatus })
        .eq('id', booking.id);

      if (inspectionType === 'after_trip' && beforeInspection && inspectionId) {
        await checkAndCreateDamageClaim(inspectionId);
      }

      // Auto-set vehicle to 'maintenance' if damage found in after-trip inspection
      if (inspectionType === 'after_trip') {
        const hasDamage = parts.some(p => (partConditions[p.id]?.condition || 'good') !== 'good');
        if (hasDamage && booking.vehicle_id) {
          await supabase.from('vehicles').update({ status: 'maintenance' }).eq('id', booking.vehicle_id);
          toast.warning('Vehicle marked as unavailable (under maintenance) due to damage found.');
        }
      }

      setHasChanges(false);
      toast.success(`${inspectionType === 'before_trip' ? 'Before Trip' : 'After Trip'} inspection saved successfully!`);
      onComplete?.();
    } catch (err: any) {
      console.error('Error saving inspection:', err);
      toast.error('Failed to save inspection: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const checkAndCreateDamageClaim = async (afterInspectionId: string) => {
    const damages: any[] = [];
    
    parts.forEach(p => {
      const beforeCond = beforeInspection?.inspection_items?.find((i: any) => i.part_id === p.id)?.condition || 'good';
      const afterCond = partConditions[p.id]?.condition || 'good';
      
      const conditionOrder = ['good', 'minor_damage', 'major_damage', 'missing'];
      if (conditionOrder.indexOf(afterCond) > conditionOrder.indexOf(beforeCond)) {
        damages.push({
          part_name: p.part_name,
          before_condition: beforeCond,
          after_condition: afterCond,
          damage_description: partConditions[p.id]?.damage_description || '',
          repair_cost: partConditions[p.id]?.repair_cost || p.default_cost || 0,
        });
      }
    });

    if (damages.length > 0) {
      const totalCost = damages.reduce((sum, d) => sum + Number(d.repair_cost || 0), 0);
      
      const { data: claim, error: claimError } = await supabase
        .from('damage_claims')
        .insert({
          booking_id: booking.id,
          vehicle_id: booking.vehicle_id,
          customer_id: booking.user_id,
          customer_name: booking.customer_name || booking.user_profiles?.full_name,
          customer_email: booking.customer_email || booking.user_profiles?.email,
          customer_phone: booking.customer_phone || booking.user_profiles?.phone,
          before_inspection_id: beforeInspection.id,
          after_inspection_id: afterInspectionId,
          total_damage_cost: totalCost,
          status: 'pending',
        })
        .select()
        .single();

      if (claimError) {
        console.error('Error creating damage claim:', claimError);
        return;
      }

      const claimItems = damages.map(d => ({
        claim_id: claim.id,
        ...d
      }));

      await supabase.from('damage_claim_items').insert(claimItems);
      
      toast.warning(`${damages.length} damage(s) detected! Damage claim #${claim.claim_number} created with total cost NPR ${totalCost.toLocaleString()}`);
    }
  };

  const damagedPartsCount = useMemo(() => {
    return Object.values(partConditions).filter(p => p.condition !== 'good').length;
  }, [partConditions]);

  const totalDamageCost = useMemo(() => {
    return Object.entries(partConditions).reduce((sum, [_, data]) => {
      if (data.condition !== 'good') {
        return sum + Number(data.repair_cost || 0);
      }
      return sum;
    }, 0);
  }, [partConditions]);

  // Download Before Trip Condition Report PDF - Full A4 Page Version
  const downloadBeforeTripReport = async () => {
    const vehicleName = booking?.vehicles?.name || booking?.vehicle_name || 'Vehicle';
    const vehicleNumber = booking?.vehicles?.vehicle_number || booking?.vehicle_number || 'N/A';
    const customerName = booking?.customer_name || booking?.user_profiles?.full_name || 'N/A';
    const customerPhone = booking?.customer_phone || booking?.user_profiles?.phone || 'N/A';
    const inspectionDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    // Fetch booking details including the VB-xxxx booking_id
    let bookingCode = 'N/A', pickupDate = '', returnDate = '';
    try {
      const { data } = await supabase.from('bookings').select('booking_id, pickup_date, return_date').eq('id', booking.id).maybeSingle();
      if (data) {
        bookingCode = data.booking_id || booking?.booking_id || 'N/A';
        pickupDate = data.pickup_date ? new Date(data.pickup_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
        returnDate = data.return_date ? new Date(data.return_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
      }
    } catch {}

    // Fetch dynamic company settings
    let companyName = 'A.S. MOBILITY PVT. LTD.';
    let companyTagline = 'DRIVE | RENT | TRUST';
    let companyAddress = 'Banasthali, Kathmandu';
    let companyPhone = '+977 970-452-0781';
    let companyEmail = 'info@asselfdrive.com';
    try {
      const { data: settings } = await supabase.from('app_settings').select('*').in('key', ['company_name', 'company_tagline', 'company_address', 'company_phone', 'company_email']);
      if (settings) {
        settings.forEach((s: any) => {
          if (s.key === 'company_name' && s.value) companyName = s.value;
          if (s.key === 'company_tagline' && s.value) companyTagline = s.value;
          if (s.key === 'company_address' && s.value) companyAddress = s.value;
          if (s.key === 'company_phone' && s.value) companyPhone = s.value;
          if (s.key === 'company_email' && s.value) companyEmail = s.value;
        });
      }
    } catch {}

    // Condition label - use text instead of symbols for PDF compatibility
    const condLabel = (c: string) => c === 'good' ? 'Good' : c === 'minor_damage' ? 'Minor' : c === 'major_damage' ? 'Major' : c === 'missing' ? 'Missing' : c;

    // Create A4 document (210mm x 297mm)
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pw = 210; // A4 width in mm
    const ph = 297; // A4 height in mm
    const m = 12; // margin
    let y = 15;

    // === HEADER with dynamic company info ===
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(31, 118, 104);
    doc.text(companyName, pw / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(companyTagline, pw / 2, y, { align: 'center' });
    y += 4;
    doc.setFontSize(8);
    doc.text(`${companyAddress} | ${companyPhone} | ${companyEmail}`, pw / 2, y, { align: 'center' });
    y += 5;
    doc.setDrawColor(31, 118, 104);
    doc.setLineWidth(0.6);
    doc.line(m, y, pw - m, y);
    y += 8;

    // === TITLE ===
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30);
    doc.text('BEFORE TRIP VEHICLE CONDITION REPORT', pw / 2, y, { align: 'center' });
    y += 10;

    // === RENTAL INFO BOX ===
    doc.setFillColor(248, 250, 252);
    doc.rect(m, y, pw - m * 2, 28, 'F');
    doc.setDrawColor(200);
    doc.setLineWidth(0.3);
    doc.rect(m, y, pw - m * 2, 28, 'S');

    const col1 = m + 4, col2 = m + 35, col3 = pw / 2 + 5, col4 = pw / 2 + 35;
    let infoY = y + 6;
    doc.setFontSize(8);

    // Row 1
    doc.setTextColor(100); doc.setFont('helvetica', 'normal'); doc.text('Booking ID:', col1, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(bookingCode, col2, infoY);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Inspection Date:', col3, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(inspectionDate, col4, infoY);

    // Row 2
    infoY += 7;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Customer:', col1, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(customerName.slice(0, 30), col2, infoY);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Phone:', col3, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(customerPhone, col4, infoY);

    // Row 3
    infoY += 7;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Vehicle:', col1, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(`${vehicleName} (${vehicleNumber})`, col2, infoY);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Rental Period:', col3, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(`${pickupDate || 'N/A'} to ${returnDate || 'N/A'}`, col4, infoY);

    // Row 4
    infoY += 7;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Fuel Level:', col1, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text((inspectionData.fuel_level || 'N/A').toUpperCase(), col2, infoY);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.text('Odometer:', col3, infoY);
    doc.setTextColor(30); doc.setFont('helvetica', 'bold'); doc.text(inspectionData.odometer_reading ? `${inspectionData.odometer_reading} km` : 'N/A', col4, infoY);

    y += 34;

    // === PARTS TABLE SECTION ===
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30);
    doc.text('VEHICLE PARTS INSPECTION CHECKLIST', m, y);
    y += 6;

    // Group parts by category
    const exteriorParts = parts.filter(p => p.part_category === 'exterior');
    const interiorParts = parts.filter(p => p.part_category === 'interior');
    const documentParts = parts.filter(p => p.part_category === 'documents');

    // Calculate column positions for 3 columns - use full width
    const colW = (pw - m * 2 - 6) / 3;
    const tableStartY = y;
    const rowH = 6; // Larger row height for better readability

    // Helper function to draw parts in a column
    const drawPartsColumn = (partsArray: typeof parts, startX: number, startY: number, title: string) => {
      let cy = startY;
      
      // Category header
      doc.setFillColor(31, 118, 104);
      doc.rect(startX, cy, colW, 7, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255);
      doc.text(title.toUpperCase(), startX + 3, cy + 5);
      cy += 8;

      // Parts list
      doc.setFontSize(8);
      partsArray.forEach((part, idx) => {
        const cond = partConditions[part.id] || { condition: 'good' };
        const isGood = cond.condition === 'good';
        
        // Alternating row background
        if (idx % 2 === 0) {
          doc.setFillColor(245, 247, 250);
          doc.rect(startX, cy, colW, rowH, 'F');
        }
        // Border
        doc.setDrawColor(230);
        doc.setLineWidth(0.1);
        doc.rect(startX, cy, colW, rowH, 'S');

        // Part name
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(50);
        doc.text(part.part_name.slice(0, 16), startX + 2, cy + 4);

        // Condition - use "Good" text instead of checkmark
        if (isGood) {
          doc.setTextColor(16, 150, 100);
          doc.setFont('helvetica', 'bold');
          doc.text('Good', startX + colW - 12, cy + 4);
        } else {
          if (cond.condition === 'minor_damage') doc.setTextColor(220, 140, 20);
          else if (cond.condition === 'major_damage') doc.setTextColor(220, 50, 50);
          else doc.setTextColor(100, 100, 100);
          doc.setFont('helvetica', 'bold');
          doc.text(condLabel(cond.condition), startX + colW - 14, cy + 4);
        }

        cy += rowH;
      });

      return cy;
    };

    // Draw 3 columns
    const col1X = m;
    const col2X = m + colW + 3;
    const col3X = m + (colW + 3) * 2;

    const endY1 = drawPartsColumn(exteriorParts, col1X, tableStartY, `Exterior (${exteriorParts.length})`);
    const endY2 = drawPartsColumn(interiorParts, col2X, tableStartY, `Interior (${interiorParts.length})`);
    const endY3 = drawPartsColumn(documentParts, col3X, tableStartY, `Documents (${documentParts.length})`);

    y = Math.max(endY1, endY2, endY3) + 8;

    // === SUMMARY BOX ===
    const goodCount = Object.values(partConditions).filter(p => p.condition === 'good').length;
    const issueCount = parts.length - goodCount;

    doc.setFillColor(issueCount === 0 ? 235 : 255, issueCount === 0 ? 250 : 245, issueCount === 0 ? 240 : 235);
    doc.roundedRect(m, y, pw - m * 2, 14, 2, 2, 'F');
    doc.setDrawColor(issueCount === 0 ? 16 : 220, issueCount === 0 ? 160 : 80, issueCount === 0 ? 110 : 80);
    doc.setLineWidth(0.4);
    doc.roundedRect(m, y, pw - m * 2, 14, 2, 2, 'S');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30);
    doc.text('INSPECTION SUMMARY:', m + 5, y + 6);
    doc.setTextColor(16, 150, 100);
    doc.text(`${goodCount} Good`, m + 55, y + 6);
    doc.setTextColor(220, 60, 60);
    doc.text(`${issueCount} Issues`, m + 80, y + 6);
    
    doc.setFontSize(8);
    doc.setTextColor(issueCount === 0 ? 16 : 150, issueCount === 0 ? 130 : 50, issueCount === 0 ? 90 : 50);
    doc.text(issueCount === 0 ? 'VEHICLE IN GOOD CONDITION - READY FOR HANDOVER' : 'ISSUES NOTED - PLEASE REVIEW BEFORE HANDOVER', m + 110, y + 6);

    // Notes (if any)
    if (inspectionData.notes) {
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80);
      doc.text(`Notes: ${inspectionData.notes.slice(0, 80)}`, m + 5, y + 11);
    }

    y += 20;

    // === SIGNATURE SECTION - Position at bottom of page ===
    // Calculate remaining space and position signatures appropriately
    const sigSectionHeight = 55;
    const sigStartY = Math.max(y, ph - m - sigSectionHeight);
    
    doc.setDrawColor(180);
    doc.setLineWidth(0.3);
    doc.line(m, sigStartY, pw - m, sigStartY);
    
    const sigW = (pw - m * 2 - 20) / 2;
    let sigY = sigStartY + 8;

    // Customer side
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50);
    doc.text("CUSTOMER'S ACKNOWLEDGMENT", m, sigY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100);
    sigY += 6;
    doc.text('I confirm I have received the vehicle in the', m, sigY);
    sigY += 4;
    doc.text('condition stated above.', m, sigY);
    sigY += 20;
    doc.setDrawColor(120);
    doc.setLineWidth(0.4);
    doc.line(m, sigY, m + sigW, sigY);
    doc.setFontSize(7);
    doc.setTextColor(100);
    doc.text('Signature & Date', m, sigY + 5);

    // Company side
    sigY = sigStartY + 8;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50);
    doc.text('AUTHORIZED BY', pw - m - sigW, sigY);
    doc.setTextColor(31, 118, 104);
    doc.text(companyName, pw - m - sigW + 35, sigY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100);
    sigY += 6;
    doc.text('Vehicle handed over in above condition.', pw - m - sigW, sigY);
    sigY += 24;
    doc.setDrawColor(120);
    doc.line(pw - m - sigW, sigY, pw - m, sigY);
    doc.setFontSize(7);
    doc.text('Authorized Signature & Stamp', pw - m - sigW, sigY + 5);

    // === FOOTER at very bottom ===
    const footerY = ph - 8;
    doc.setFontSize(7);
    doc.setTextColor(130);
    doc.text('This document certifies the vehicle condition at handover. Both parties acknowledge the recorded condition.', pw / 2, footerY - 4, { align: 'center' });
    doc.setTextColor(31, 118, 104);
    doc.setFont('helvetica', 'bold');
    doc.text(`${companyName} - Your Trusted Self-Drive Partner in Nepal`, pw / 2, footerY, { align: 'center' });

    doc.save(`Before-Trip-Report-${bookingCode}.pdf`);
    toast.success('Before Trip Report downloaded!');
  };

  if (loading) {
    return (
      <div className={`${panel} p-8 text-center`}>
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[#1f7668] border-t-transparent"></div>
        <p className="mt-2 text-sm text-slate-500">Loading inspection checklist...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className={`${panel} p-4`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold">
              {inspectionType === 'before_trip' ? '🚗 Before Trip Inspection' : '🔍 After Trip Inspection'}
            </h2>
            <p className="text-sm text-slate-500">
              {booking?.vehicles?.name || booking?.vehicle_name} • {booking?.vehicles?.vehicle_number || booking?.vehicle_number}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Booking #{booking?.booking_id}</p>
            <p className="text-xs text-slate-500">{booking?.customer_name}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={`${panel} p-3 text-center`}>
          <p className="text-2xl font-bold text-emerald-600">{parts.length - damagedPartsCount}</p>
          <p className="text-xs text-slate-500">Good Condition</p>
        </div>
        <div className={`${panel} p-3 text-center`}>
          <p className="text-2xl font-bold text-amber-600">{damagedPartsCount}</p>
          <p className="text-xs text-slate-500">Issues Found</p>
        </div>
        <div className={`${panel} p-3 text-center`}>
          <p className="text-2xl font-bold text-rose-600">NPR {totalDamageCost.toLocaleString()}</p>
          <p className="text-xs text-slate-500">Estimated Cost</p>
        </div>
        <div className={`${panel} p-3 text-center`}>
          <p className="text-2xl font-bold text-blue-600">{parts.length}</p>
          <p className="text-xs text-slate-500">Total Parts</p>
        </div>
      </div>

      <div className={`${panel} p-4`}>
        <h3 className="mb-3 font-semibold">General Information</h3>
        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Fuel Level</label>
            <select
              className={inp}
              value={inspectionData.fuel_level}
              onChange={(e) => { setInspectionData(prev => ({ ...prev, fuel_level: e.target.value })); markChanged(); }}
            >
              {FUEL_LEVELS.map(f => (
                <option key={f} value={f}>{f.replace('/', ' / ').toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Odometer (km)</label>
            <input
              type="number"
              className={inp}
              value={inspectionData.odometer_reading}
              onChange={(e) => { setInspectionData(prev => ({ ...prev, odometer_reading: e.target.value })); markChanged(); }}
              placeholder="e.g., 45230"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Overall Condition</label>
            <select
              className={inp}
              value={inspectionData.overall_condition}
              onChange={(e) => { setInspectionData(prev => ({ ...prev, overall_condition: e.target.value })); markChanged(); }}
            >
              <option value="excellent">Excellent</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Quick Set All</label>
            <select
              className={inp}
              onChange={(e) => e.target.value && setAllPartsCondition(e.target.value)}
              defaultValue=""
            >
              <option value="">-- Select --</option>
              {CONDITIONS.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeCategory === cat
                ? 'bg-[#1f7668] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-white/5 dark:border-white/10 dark:text-slate-300'
            }`}
          >
            {cat.charAt(0).toUpperCase() + cat.slice(1)} ({partsByCategory[cat]?.length || 0})
          </button>
        ))}
        <button onClick={() => setShowAddPart(true)} className="whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold border border-dashed border-slate-300 text-slate-500 hover:bg-slate-50 hover:text-[#1f7668] dark:border-white/20 dark:text-slate-400 dark:hover:bg-white/5 transition">
          + Add Part
        </button>
      </div>

      {/* Add Part Modal */}
      {showAddPart && (
        <div className={`${panel} p-4 mb-3 border-2 border-dashed border-[#1f7668]/30`}>
          <h4 className="text-sm font-bold mb-3 dark:text-white">Add Custom Part to Checklist</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Part Name *</label>
              <input value={newPart.part_name} onChange={(e) => setNewPart({ ...newPart, part_name: e.target.value })} className={inp} placeholder="e.g. Roof Rack" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Category</label>
              <select value={newPart.part_category} onChange={(e) => setNewPart({ ...newPart, part_category: e.target.value })} className={inp}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Default Cost (NPR)</label>
              <input type="number" value={newPart.default_cost} onChange={(e) => setNewPart({ ...newPart, default_cost: e.target.value })} className={inp} placeholder="5000" />
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={handleAddPart} className="rounded-xl bg-[#1f7668] px-4 py-2 text-sm font-semibold text-white hover:bg-[#185f54]">Add Part</button>
            <button onClick={() => setShowAddPart(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300">Cancel</button>
          </div>
        </div>
      )}

      <div className={`${panel} overflow-hidden`}>
        <div className="max-h-[400px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Part</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Condition</th>
                {inspectionType === 'after_trip' && (
                  <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Before</th>
                )}
                <th className="px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300">Notes</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 dark:text-slate-300">Cost (NPR)</th>
                <th className="px-2 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {(partsByCategory[activeCategory] || []).map(part => {
                const cond = partConditions[part.id] || { condition: 'good', damage_description: '', repair_cost: part.default_cost };
                const conditionInfo = CONDITIONS.find(c => c.value === cond.condition) || CONDITIONS[0];
                const beforeCond = cond.before_condition;
                const hasChanged = inspectionType === 'after_trip' && beforeCond && beforeCond !== cond.condition;
                
                return (
                  <tr key={part.id} className={`${hasChanged ? 'bg-amber-50 dark:bg-amber-500/10' : ''}`}>
                    <td className="px-4 py-3">
                      <span className="font-medium">{part.part_name}</span>
                      {hasChanged && <span className="ml-2 text-xs text-amber-600">⚠️ Changed</span>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className={`rounded-lg px-2 py-1 text-xs font-semibold ${conditionInfo.color}`}
                        value={cond.condition}
                        onChange={(e) => updatePartCondition(part.id, 'condition', e.target.value)}
                      >
                        {CONDITIONS.map(c => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </td>
                    {inspectionType === 'after_trip' && (
                      <td className="px-4 py-3">
                        {beforeCond && (
                          <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${CONDITIONS.find(c => c.value === beforeCond)?.color || ''}`}>
                            {CONDITIONS.find(c => c.value === beforeCond)?.label || beforeCond}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      {cond.condition !== 'good' && (
                        <input
                          type="text"
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-white/10 dark:bg-white/5"
                          placeholder="Describe damage..."
                          value={cond.damage_description}
                          onChange={(e) => updatePartCondition(part.id, 'damage_description', e.target.value)}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {cond.condition !== 'good' ? (
                        <input
                          type="number"
                          className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs dark:border-white/10 dark:bg-white/5"
                          value={cond.repair_cost}
                          onChange={(e) => updatePartCondition(part.id, 'repair_cost', e.target.value)}
                        />
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-2 py-3">
                      <button onClick={(e) => { e.stopPropagation(); handleDeletePart(part.id); }} className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition" title="Remove part">
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`${panel} p-4`}>
        <label className="mb-2 block text-sm font-semibold">Additional Notes</label>
        <textarea
          className={inp}
          rows={3}
          value={inspectionData.notes}
          onChange={(e) => { setInspectionData(prev => ({ ...prev, notes: e.target.value })); markChanged(); }}
          placeholder="Any additional observations..."
        />
      </div>

      <div className="flex justify-between gap-3">
        <button
          onClick={onCancel}
          className="rounded-xl border border-slate-200 px-6 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:text-slate-300"
        >
          Cancel
        </button>
        <div className="flex items-center gap-3">
          {hasChanges && (
            <span className="text-xs text-amber-600 flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse"></span>
              Unsaved changes
            </span>
          )}
          {saving && (
            <span className="text-xs text-blue-600 flex items-center gap-1">
              <span className="inline-block h-3 w-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></span>
              Auto-saving...
            </span>
          )}
          {!hasChanges && existingInspectionId && !saving && (
            <span className="text-xs text-emerald-600 flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">check_circle</span>
              Saved
            </span>
          )}
          {inspectionType === 'before_trip' && (
            <button
              onClick={downloadBeforeTripReport}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Download Report
            </button>
          )}
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1f7668] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            {saving ? 'Saving...' : 'Complete Inspection'}
          </button>
        </div>
      </div>
    </div>
  );
}
