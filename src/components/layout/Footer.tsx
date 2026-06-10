'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

// Default company settings
const DEFAULT_COMPANY = {
  phone: '+977 970-452-0781',
  email: 'info@asselfdrive.com',
  address: 'Banasthali, Kathmandu, Nepal',
};

// Logo component with fallback
function CompanyLogo({ className = "" }: { className?: string }) {
  const [hasError, setHasError] = useState(false);
  
  if (hasError) {
    // Fallback to text-based logo when image is not found
    return (
      <div className={`${className} bg-gradient-to-br from-[#1f7668] to-[#2c766e] rounded-full flex items-center justify-center`}>
        <span className="text-white font-extrabold text-[18px]">AS</span>
      </div>
    );
  }
  
  return (
    <img 
      src="/assets/images/ASMOBILITY.jpeg" 
      alt="A.S. Mobility Pvt. Ltd." 
      className={`${className} object-cover rounded-full border-2 border-[#1a5a8a]/20`}
      onError={() => setHasError(true)}
    />
  );
}

export default function Footer() {
  const year = new Date().getFullYear();
  const [company, setCompany] = useState(DEFAULT_COMPANY);

  // Fetch company settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('*');

        if (appSettings && appSettings.length > 0) {
          const settingsMap: Record<string, string> = {};
          appSettings.forEach((s: any) => {
            settingsMap[s.key] = s.value;
          });

          if (settingsMap.company_phone || settingsMap.company_email || settingsMap.company_address) {
            setCompany({
              phone: settingsMap.company_phone || DEFAULT_COMPANY.phone,
              email: settingsMap.company_email || DEFAULT_COMPANY.email,
              address: settingsMap.company_address || DEFAULT_COMPANY.address,
            });
          }
        }
      } catch (err) {
        // Use default settings
      }
    };

    fetchSettings();
  }, []);

  const openTerms = () => {
    // Trigger the Terms floating button's modal via a custom event
    const termsBtn = document.querySelector('[aria-label="View Terms and Conditions"]') as HTMLButtonElement;
    if (termsBtn) termsBtn.click();
  };

  return (
    <footer className="vrs-footer vrs-theme-scope relative mt-20 bg-[#e8e6df] dark:bg-slate-900">
      <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1fr_1.5fr] lg:gap-16">
          <div className="max-w-[280px]">
            <div className="mb-4 flex items-center gap-3">
              <CompanyLogo className="h-[50px] w-[50px]" />
              <div>
                <h2 className="text-[20px] font-black leading-none tracking-tight">
                  <span className="text-[#E58C4E]">A.S.</span>
                  <span className="text-slate-800 dark:text-slate-100"> Mobility</span>
                </h2>
                <p className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">DRIVE | RENT | TRUST</p>
              </div>
            </div>
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Your trusted partner for premium vehicle rentals in Nepal. We offer a wide selection of well-maintained cars, transparent pricing, and exceptional customer service.
            </p>
          </div>

          <div>
            <h3 className="mb-5 text-[15px] font-bold text-slate-800 dark:text-slate-100">Contact Info</h3>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="material-symbols-outlined mt-0.5 text-[18px] text-slate-400 dark:text-slate-500">location_on</span>
                <div className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400"><div>{company.address.split(',')[0]}</div><div>{company.address.split(',').slice(1).join(',').trim()}</div></div>
              </li>
              <li className="flex items-start gap-3">
                <span className="material-symbols-outlined mt-0.5 text-[18px] text-slate-400 dark:text-slate-500">phone</span>
                <div className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400"><a href={`tel:${company.phone.replace(/\s/g, '')}`} className="transition-colors hover:text-[#ff6b35]">{company.phone}</a></div>
              </li>
              <li className="flex items-start gap-3">
                <span className="material-symbols-outlined mt-0.5 text-[18px] text-slate-400 dark:text-slate-500">mail</span>
                <a href={`mailto:${company.email}`} className="text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400">{company.email}</a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-5 text-[15px] font-bold text-slate-800 dark:text-slate-100">Quick Links</h3>
            <ul className="space-y-3">
              <li><Link href="/booking" className="inline-flex items-center text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400"><span className="mr-2 text-slate-400">›</span>Book Now</Link></li>
              <li><Link href="/vehicles" className="inline-flex items-center text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400"><span className="mr-2 text-slate-400">›</span>Our Vehicles</Link></li>
              <li><Link href="/vendor-enquiry" className="inline-flex items-center text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400"><span className="mr-2 text-slate-400">›</span>Become a Vendor</Link></li>
              <li><Link href="/contact" className="inline-flex items-center text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400"><span className="mr-2 text-slate-400">›</span>Contact Us</Link></li>
              <li><button onClick={openTerms} className="inline-flex items-center text-[13px] text-slate-600 transition-colors hover:text-[#ff6b35] dark:text-slate-400"><span className="mr-2 text-slate-400">›</span>Terms &amp; Conditions</button></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-5 text-[15px] font-bold text-slate-800 dark:text-slate-100">Follow Us</h3>
            <div className="flex items-center gap-2.5">
              <a href="https://www.facebook.com/DOSnepal1/" target="_blank" rel="noopener noreferrer" className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 transition hover:border-[#1877f2] hover:bg-[#1877f2] hover:text-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400" aria-label="Facebook">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-300/50 py-6 dark:border-slate-700">
        <p className="text-center text-[12px] text-slate-500 dark:text-slate-400">Copyright &copy;{year} <span className="text-[#E58C4E] font-semibold">A.S.</span><span className="font-semibold"> Mobility Pvt. Ltd.</span> All rights reserved</p>
      </div>
    </footer>
  );
}
