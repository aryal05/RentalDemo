'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

const GOOGLE_MAPS_URL = 'https://maps.app.goo.gl/hqrGgtSVxFqvwA427';
const FACEBOOK_URL = 'https://www.facebook.com/DOSnepal1';

export default function FindUs() {
  const [company, setCompany] = useState({
    name: 'A.S. MOBILITY PVT. LTD.',
    address: 'Banasthali, Kathmandu-15, Nepal',
    phone: '+977 970-452-0781',
    email: 'info@asselfdrive.com',
  });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await supabase
          .from('app_settings')
          .select('*')
          .in('key', ['company_name', 'company_address', 'company_phone', 'company_email']);

        if (data) {
          const settings: Record<string, string> = {};
          data.forEach((s: any) => { settings[s.key] = s.value; });
          setCompany({
            name: settings.company_name || company.name,
            address: settings.company_address || company.address,
            phone: settings.company_phone || company.phone,
            email: settings.company_email || company.email,
          });
        }
      } catch {}
    };
    fetchSettings();
  }, []);

  return (
    <section className="py-16 px-6 bg-white dark:bg-[#0e1418]">
      <div className="max-w-[1200px] mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-[#1f7668] dark:text-[#5bbfb5] text-sm font-semibold uppercase tracking-wider mb-2">
            Visit Us
          </p>
          <h2 className="text-[#1a2a2f] dark:text-white text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Poppins', sans-serif" }}>
            Find Us on the Map
          </h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Come visit our office in Kathmandu for the best self-drive car rental experience in Nepal.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 items-center">
          {/* Map Embed */}
          <div className="relative rounded-2xl overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:shadow-none border border-slate-200 dark:border-white/10 h-[350px] lg:h-[400px]">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3532.7066977256167!2d85.2874473!3d27.6985!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39eb19c1fe64e821%3A0x1234567890abcdef!2sBanasthali%2C%20Kathmandu%2044600%2C%20Nepal!5e0!3m2!1sen!2snp!4v1699999999999!5m2!1sen!2snp"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="A.S. Mobility Location"
              className="grayscale-[20%] hover:grayscale-0 transition-all duration-500"
            />
            {/* Overlay with CTA */}
            <a
              href={GOOGLE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-auto flex items-center justify-center gap-2 bg-[#1f7668] text-white px-5 py-3 rounded-xl font-semibold text-sm shadow-lg hover:bg-[#185f54] transition-all hover:-translate-y-0.5"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
              </svg>
              Open in Google Maps
            </a>
          </div>

          {/* Contact Info Card */}
          <div className="space-y-6">
            {/* Company Name */}
            <div className="bg-gradient-to-br from-[#1f7668] to-[#2a9d8f] rounded-2xl p-6 text-white shadow-[0_8px_30px_rgba(31,118,104,0.25)]">
              <h3 className="text-2xl font-bold mb-2">{company.name}</h3>
              <p className="text-white/80 text-sm">DRIVE | RENT | TRUST</p>
            </div>

            {/* Contact Details */}
            <div className="bg-[#F8F9F7] dark:bg-[#1a2228] rounded-2xl p-6 border border-slate-100 dark:border-white/5">
              <h4 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Contact Details</h4>
              
              <div className="space-y-4">
                {/* Address */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#1f7668]/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-[#1f7668]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Address</p>
                    <p className="text-slate-800 dark:text-white font-medium">{company.address}</p>
                  </div>
                </div>

                {/* Phone */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#1f7668]/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-[#1f7668]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Phone</p>
                    <a href={`tel:${company.phone}`} className="text-[#1f7668] dark:text-[#5bbfb5] font-semibold hover:underline">{company.phone}</a>
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#1f7668]/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-[#1f7668]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">Email</p>
                    <a href={`mailto:${company.email}`} className="text-[#1f7668] dark:text-[#5bbfb5] font-semibold hover:underline">{company.email}</a>
                  </div>
                </div>
              </div>
            </div>

            {/* Social Links */}
            <div className="flex gap-3">
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 bg-[#1877F2] text-white px-4 py-3 rounded-xl font-semibold text-sm hover:bg-[#166FE5] transition-all hover:-translate-y-0.5 shadow-md"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                Follow on Facebook
              </a>
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 bg-white dark:bg-[#1a2228] border-2 border-slate-200 dark:border-white/10 text-slate-700 dark:text-white px-4 py-3 rounded-xl font-semibold text-sm hover:border-[#1f7668] hover:text-[#1f7668] transition-all hover:-translate-y-0.5"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C7.802 0 4 3.403 4 7.602 4 11.8 7.469 16.812 12 24c4.531-7.188 8-12.2 8-16.398C20 3.403 16.199 0 12 0zm0 11a3 3 0 110-6 3 3 0 010 6z"/>
                </svg>
                Get Directions
              </a>
            </div>

            {/* Hours */}
            <div className="bg-amber-50 dark:bg-amber-500/10 rounded-xl p-4 border border-amber-200 dark:border-amber-500/20">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <span className="font-semibold text-sm">Open 7 Days a Week</span>
              </div>
              <p className="text-amber-600 dark:text-amber-400 text-sm mt-1 ml-7">6:00 AM - 10:00 PM</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
