'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';
import { jsPDF } from 'jspdf';

const panel = 'rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const heading = 'text-[20px] font-extrabold tracking-[-0.02em]';
const inp = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f7668] dark:border-white/10 dark:bg-white/5 dark:text-slate-100';

interface CompanySettings {
  id: string;
  company_name: string;
  tagline: string;
  address: string;
  website: string;
  email: string;
  phone: string;
  terms_conditions: string[];
}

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

export default function AdminSettings() {
  const toast = useToast();
  const [settings, setSettings] = useState<CompanySettings>({
    id: '',
    company_name: 'A.S. MOBILITY PVT. LTD.',
    tagline: 'DRIVE | RENT | TRUST',
    address: 'Banasthali, Kathmandu, Nepal',
    website: 'www.asselfdrive.com',
    email: 'info@asselfdrive.com',
    phone: '+977 970-452-0781',
    terms_conditions: DEFAULT_TERMS,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'company' | 'terms'>('company');
  const [termsText, setTermsText] = useState('');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      // First try app_settings (always available)
      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('*');

      if (appSettings && appSettings.length > 0) {
        const settingsMap: Record<string, string> = {};
        appSettings.forEach((s: any) => {
          settingsMap[s.key] = s.value;
        });

        // Build settings from app_settings
        const loadedSettings = {
          id: settings.id,
          company_name: settingsMap.company_name || DEFAULT_TERMS[0] ? 'A.S. MOBILITY PVT. LTD.' : settings.company_name,
          tagline: settingsMap.company_tagline || settings.tagline,
          address: settingsMap.company_address || settings.address,
          website: settingsMap.company_website || settings.website,
          email: settingsMap.company_email || settings.email,
          phone: settingsMap.company_phone || settings.phone,
          terms_conditions: settings.terms_conditions,
        };

        // Update company_name properly
        if (settingsMap.company_name) {
          loadedSettings.company_name = settingsMap.company_name;
        }

        setSettings(loadedSettings);

        // Load terms
        if (settingsMap.terms_conditions) {
          try {
            const parsed = JSON.parse(settingsMap.terms_conditions);
            if (Array.isArray(parsed)) {
              setTermsText(parsed.join('\n'));
            }
          } catch {
            // If JSON parse fails, use as plain text
            const lines = settingsMap.terms_conditions
              .split('\n')
              .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
              .filter((line: string) => line.length > 0);
            if (lines.length > 0) {
              setTermsText(lines.join('\n'));
            } else {
              setTermsText(DEFAULT_TERMS.join('\n'));
            }
          }
        } else if (settingsMap.terms_and_conditions) {
          // Check old key name
          try {
            const parsed = JSON.parse(settingsMap.terms_and_conditions);
            if (Array.isArray(parsed)) {
              setTermsText(parsed.join('\n'));
            }
          } catch {
            const lines = settingsMap.terms_and_conditions
              .split('\n')
              .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
              .filter((line: string) => line.length > 0);
            if (lines.length > 0) {
              setTermsText(lines.join('\n'));
            } else {
              setTermsText(DEFAULT_TERMS.join('\n'));
            }
          }
        } else {
          setTermsText(DEFAULT_TERMS.join('\n'));
        }
      } else {
        // Use defaults
        setTermsText(DEFAULT_TERMS.join('\n'));
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
      setTermsText(DEFAULT_TERMS.join('\n'));
    } finally {
      setLoading(false);
    }
  };

  // Parse terms from textarea - each line is one term
  const parseTermsFromText = (text: string): string[] => {
    return text
      .split('\n')
      .map(line => line.replace(/^\d+\.\s*/, '').trim()) // Remove any numbers user might add
      .filter(line => line.length > 0);
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const termsArray = parseTermsFromText(termsText);
      
      console.log('Saving terms array:', termsArray.length, 'items');
      
      // Save to app_settings one by one
      const settingsToSave = [
        { key: 'company_name', value: settings.company_name },
        { key: 'company_tagline', value: settings.tagline },
        { key: 'company_address', value: settings.address },
        { key: 'company_website', value: settings.website },
        { key: 'company_email', value: settings.email },
        { key: 'company_phone', value: settings.phone },
        { key: 'terms_conditions', value: JSON.stringify(termsArray) },
      ];

      let hasErrors = false;
      let errorMessages: string[] = [];
      
      for (const s of settingsToSave) {
        // First try to check if key exists
        const { data: existing, error: selectError } = await supabase
          .from('app_settings')
          .select('id')
          .eq('key', s.key)
          .maybeSingle();
        
        if (selectError) {
          console.error(`Error checking ${s.key}:`, selectError);
          errorMessages.push(`Check ${s.key}: ${selectError.message}`);
          hasErrors = true;
          continue;
        }
        
        if (existing) {
          // Update existing
          const { error } = await supabase
            .from('app_settings')
            .update({ value: s.value, updated_at: new Date().toISOString() })
            .eq('key', s.key);
          
          if (error) {
            console.error(`Error updating ${s.key}:`, error);
            errorMessages.push(`Update ${s.key}: ${error.message}`);
            hasErrors = true;
          } else {
            console.log(`Updated ${s.key}`);
          }
        } else {
          // Insert new
          const { error } = await supabase
            .from('app_settings')
            .insert({ key: s.key, value: s.value, updated_at: new Date().toISOString() });
          
          if (error) {
            console.error(`Error inserting ${s.key}:`, error);
            errorMessages.push(`Insert ${s.key}: ${error.message}`);
            hasErrors = true;
          } else {
            console.log(`Inserted ${s.key}`);
          }
        }
      }

      if (hasErrors) {
        toast.error('Save failed: ' + errorMessages[0]);
      } else {
        toast.success('Settings saved successfully!');
      }
    } catch (err: any) {
      console.error('Save error:', err);
      toast.error('Failed to save: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Download Terms & Conditions as PDF
  const downloadTermsPDF = () => {
    const termsArray = parseTermsFromText(termsText);
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const maxWidth = pageWidth - margin * 2;
    let y = 20;

    // Header
    doc.setFontSize(22);
    doc.setTextColor(20, 95, 89);
    doc.text('TERMS & CONDITIONS', pageWidth / 2, y, { align: 'center' });
    y += 10;
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`${settings.company_name} - Vehicle Rental Agreement`, pageWidth / 2, y, { align: 'center' });
    y += 5;
    doc.setDrawColor(20, 95, 89);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 12;

    // Terms
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    termsArray.forEach((term, i) => {
      const lines = doc.splitTextToSize(`${i + 1}. ${term}`, maxWidth);
      if (y + lines.length * 6 > 270) { doc.addPage(); y = 20; }
      doc.text(lines, margin, y);
      y += lines.length * 6 + 4;
    });

    // Footer
    y += 10;
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`By renting a vehicle from ${settings.company_name}, you agree to abide by these terms.`, pageWidth / 2, y, { align: 'center' });
    y += 8;
    doc.text(`Contact: ${settings.phone} | Email: ${settings.email}`, pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.text(`Location: ${settings.address}`, pageWidth / 2, y, { align: 'center' });

    doc.save(`${settings.company_name.replace(/\s+/g, '-')}-Terms-and-Conditions.pdf`);
    toast.success('PDF downloaded successfully!');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-10 w-10 border-[3px] border-[#2c766e] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Administration</p>
          <h2 className={heading}>Company Settings</h2>
          <p className="text-sm text-slate-500 mt-1">Changes will reflect across the entire website and invoices</p>
        </div>
        <button
          onClick={saveSettings}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1f7668] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#185f54] disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]">save</span>
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </header>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab('company')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${activeTab === 'company' ? 'bg-[#1f7668] text-white' : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5'}`}
        >
          <span className="material-symbols-outlined text-[16px] align-middle mr-1">business</span>
          Company Info
        </button>
        <button
          onClick={() => setActiveTab('terms')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${activeTab === 'terms' ? 'bg-[#1f7668] text-white' : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5'}`}
        >
          <span className="material-symbols-outlined text-[16px] align-middle mr-1">gavel</span>
          Terms & Conditions
        </button>
      </div>

      {/* Company Info Tab */}
      {activeTab === 'company' && (
        <div className={`${panel} p-6`}>
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#1f7668]">business</span>
            Company Information
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Company Name *
              </label>
              <input
                type="text"
                value={settings.company_name}
                onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                className={inp}
                placeholder="A.S. MOBILITY PVT. LTD."
              />
              <p className="text-xs text-slate-400 mt-1">This appears on header, footer, and invoices</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tagline
              </label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className={inp}
                placeholder="DRIVE | RENT | TRUST"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Phone Number *
              </label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className={inp}
                placeholder="+977 970-452-0781"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className={inp}
                placeholder="info@asselfdrive.com"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Website
              </label>
              <input
                type="text"
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                className={inp}
                placeholder="www.asselfdrive.com"
              />
            </div>
            
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Company Address *
              </label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className={inp}
                placeholder="Banasthali, Kathmandu, Nepal"
              />
            </div>
          </div>

          <div className="mt-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
            <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">info</span>
              Where this information appears
            </h4>
            <ul className="text-sm text-emerald-700 dark:text-emerald-400 space-y-1">
              <li>• Website Header & Footer</li>
              <li>• All Invoice/Bill documents</li>
              <li>• Contact page</li>
              <li>• WhatsApp button</li>
            </ul>
          </div>
        </div>
      )}

      {/* Terms & Conditions Tab */}
      {activeTab === 'terms' && (
        <div className={`${panel} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[#1f7668]">gavel</span>
              Terms & Conditions for Invoices
            </h3>
            <button
              onClick={downloadTermsPDF}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              Download PDF
            </button>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
            Write each term on a new line. Numbers will be added automatically when displayed.
          </p>
          
          <textarea
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            rows={18}
            className={`${inp} resize-none font-mono text-sm leading-relaxed`}
            placeholder="Valid driving license required for self-drive rentals.
Vehicle is for personal use only. Commercial, public or rental use prohibited.
No illegal activities, off-road driving, or racing allowed.
..."
          />
          
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400">
              <strong>{parseTermsFromText(termsText).length}</strong> terms • Each line = 1 term
            </span>
            <button
              onClick={() => setTermsText(DEFAULT_TERMS.join('\n'))}
              className="text-[#1f7668] hover:underline font-medium"
            >
              Reset to Default
            </button>
          </div>

          <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
            <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-500 text-[18px]">visibility</span>
              Preview (how it will look on invoices)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 max-h-[200px] overflow-y-auto">
              {parseTermsFromText(termsText).map((term, idx) => (
                <p key={idx} className="leading-tight">{idx + 1}. {term}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
