'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { jsPDF } from 'jspdf';
import { supabase } from '@/lib/supabase';

// Default values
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

export default function TermsFloatingButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [terms, setTerms] = useState<string[]>(DEFAULT_TERMS);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  // Fetch settings from database
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        // Fetch from app_settings
        const { data: appSettings, error } = await supabase
          .from('app_settings')
          .select('key, value');

        if (error) {
          console.error('Error fetching app_settings:', error);
          setLoading(false);
          return;
        }

        if (appSettings && appSettings.length > 0) {
          const settingsMap: Record<string, string> = {};
          appSettings.forEach((s: any) => {
            settingsMap[s.key] = s.value;
          });

          console.log('Loaded settings keys:', Object.keys(settingsMap));

          // Update company info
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

          // Try to load terms from terms_conditions key
          const termsValue = settingsMap.terms_conditions || settingsMap.terms_and_conditions;
          
          if (termsValue) {
            console.log('Found terms value, length:', termsValue.length);
            
            // Try JSON parse first
            try {
              const parsed = JSON.parse(termsValue);
              if (Array.isArray(parsed) && parsed.length > 0) {
                console.log('Parsed as JSON array, count:', parsed.length);
                setTerms(parsed);
              }
            } catch {
              // Not JSON, try line-separated text
              console.log('Not JSON, trying line-separated text');
              const lines = termsValue
                .split('\n')
                .map((line: string) => line.replace(/^\d+\.\s*/, '').trim())
                .filter((line: string) => line.length > 0);
              
              if (lines.length > 0) {
                console.log('Parsed as lines, count:', lines.length);
                setTerms(lines);
              }
            }
          } else {
            console.log('No terms found in database, using defaults');
          }
        }
      } catch (err) {
        console.error('Error in fetchSettings:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // Hide on admin pages
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const downloadPDF = () => {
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
    doc.text(`${company.name} - Vehicle Rental Agreement`, pageWidth / 2, y, { align: 'center' });
    y += 5;
    doc.setDrawColor(20, 95, 89);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 12;

    // Terms
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    terms.forEach((term, i) => {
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
    doc.text(`By renting a vehicle from ${company.name}, you agree to abide by these terms.`, pageWidth / 2, y, { align: 'center' });
    y += 8;
    doc.text(`Contact: ${company.phone} | Email: ${company.email}`, pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.text(`Location: ${company.address}`, pageWidth / 2, y, { align: 'center' });

    doc.save(`${company.name.replace(/\s+/g, '-')}-Terms-and-Conditions.pdf`);
  };

  // Get badge style based on term content
  const getBadgeStyle = (term: string, index: number) => {
    const lowerTerm = term.toLowerCase();
    if (lowerTerm.includes('late fee') || lowerTerm.includes('late penalty') || lowerTerm.includes('7:00 pm')) {
      return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
    }
    if (lowerTerm.includes('cleaning fee') || lowerTerm.includes('extension') || lowerTerm.includes('cancellation')) {
      return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300';
    }
    return 'bg-[#145f59]/10 text-[#145f59] dark:bg-[#145f59]/20 dark:text-[#5bbfb5]';
  };

  // Highlight important parts in term text
  const highlightTerm = (term: string) => {
    // Highlight NPR amounts and times
    return term
      .replace(/(NPR\s*[\d,]+)/gi, '<strong class="text-amber-600 dark:text-amber-400">$1</strong>')
      .replace(/(\d+:\d+\s*(AM|PM))/gi, '<strong>$1</strong>')
      .replace(/(Late fee[^.]*)/gi, '<strong class="text-rose-600 dark:text-rose-400">$1</strong>')
      .replace(/(Late penalty[^.]*)/gi, '<strong class="text-amber-600 dark:text-amber-400">$1</strong>');
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-0 bottom-24 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-40 flex items-center gap-1.5 rounded-r-xl bg-[#145f59] px-2.5 py-2.5 sm:px-3 sm:py-3 text-white shadow-lg transition-all hover:pl-4 hover:shadow-xl group"
        title="Terms & Conditions"
        aria-label="View Terms and Conditions"
      >
        <span className="material-symbols-outlined text-[18px] sm:text-[20px]">gavel</span>
        <span className="hidden sm:inline text-sm font-semibold whitespace-nowrap overflow-hidden max-w-0 group-hover:max-w-[150px] transition-all duration-300">
          Terms & Conditions
        </span>
      </button>

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setIsOpen(false)}>
          <div className="relative w-full max-w-2xl max-h-[85vh] bg-white dark:bg-[#182226] rounded-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="sticky top-0 bg-[linear-gradient(135deg,#145f59,#1a7a72)] px-6 py-4 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-[24px]">gavel</span>
                  <div>
                    <h2 className="text-xl font-bold">Terms & Conditions</h2>
                    <p className="text-sm text-white/70"><span className="text-[#ffb87a]">{company.name.split(' ')[0]}</span> {company.name.split(' ').slice(1).join(' ')} Vehicle Rental</p>
                  </div>
                </div>
                <button onClick={() => setIsOpen(false)} className="rounded-full p-2 hover:bg-white/10 transition">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto max-h-[calc(85vh-140px)]">
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <div className="h-8 w-8 border-[3px] border-[#145f59] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <ol className="space-y-4 text-sm text-slate-700 dark:text-slate-200">
                  {terms.map((term, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className={`flex-shrink-0 w-6 h-6 rounded-full ${getBadgeStyle(term, idx)} flex items-center justify-center text-xs font-bold`}>
                        {idx + 1}
                      </span>
                      <span dangerouslySetInnerHTML={{ __html: highlightTerm(term) }} />
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-slate-50 dark:bg-[#1c2a2e] px-6 py-4 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">© <span className="text-[#E58C4E]">{company.name.split(' ')[0]}</span> {company.name.split(' ').slice(1, 2).join(' ')} • {company.address.split(',').pop()?.trim()}</p>
                <button
                  onClick={downloadPDF}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#145f59] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0e4a45]"
                >
                  <span className="material-symbols-outlined text-[18px]">download</span>
                  Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
