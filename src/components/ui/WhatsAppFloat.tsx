'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';

const DEFAULT_PHONE = '9779704520781';
const DEFAULT_MESSENGER_URL = 'https://www.facebook.com/messages/t/105334994481617'; // Direct Facebook Messenger link
const DEFAULT_FACEBOOK_URL = 'https://www.facebook.com/DOSnepal1'; // Facebook page URL

const SocialFloat = () => {
  const pathname = usePathname();
  const [phoneNumber, setPhoneNumber] = useState(DEFAULT_PHONE);
  const [messengerUrl, setMessengerUrl] = useState(DEFAULT_MESSENGER_URL);
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Fetch phone number and messenger URL from settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('*')
          .in('key', ['company_phone', 'messenger_url']);

        if (appSettings) {
          appSettings.forEach((setting: any) => {
            if (setting.key === 'company_phone' && setting.value) {
              // Remove spaces, dashes, and + sign for WhatsApp format
              const cleanPhone = setting.value.replace(/[\s\-+]/g, '');
              setPhoneNumber(cleanPhone);
            }
            if (setting.key === 'messenger_url' && setting.value) {
              setMessengerUrl(setting.value);
            }
          });
        }
      } catch (err) {
        // Use defaults
      }
    };

    fetchSettings();
  }, []);
  
  // Hide on admin pages
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const message = encodeURIComponent("Hi, I'm interested in renting a vehicle from A.S. Mobility.");
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-3">
      {/* Expanded buttons */}
      <div className={`flex flex-col gap-3 transition-all duration-300 ${isExpanded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        {/* WhatsApp Button */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center w-12 h-12 rounded-full bg-[#25d366] shadow-[0_4px_16px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 group"
          aria-label="Chat on WhatsApp"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="white">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
          <span className="absolute right-14 bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap pointer-events-none shadow-lg">
            WhatsApp
          </span>
        </a>

        {/* Messenger Button */}
        <a
          href={messengerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-[#00B2FF] to-[#006AFF] shadow-[0_4px_16px_rgba(0,106,255,0.4)] transition-all duration-300 hover:scale-110 group"
          aria-label="Chat on Messenger"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="white">
            <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78c.02.59.61.98 1.16.77l1.99-.79c.17-.07.35-.08.53-.04.92.25 1.9.39 2.86.39 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm5.89 7.51l-2.91 4.61c-.46.73-1.44.89-2.08.34l-2.31-1.73c-.17-.13-.41-.13-.58 0l-3.12 2.37c-.42.32-.97-.19-.69-.63l2.91-4.61c.46-.73 1.44-.89 2.08-.34l2.31 1.73c.17.13.41.13.58 0l3.12-2.37c.42-.32.97.19.69.63z"/>
          </svg>
          <span className="absolute right-14 bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap pointer-events-none shadow-lg">
            Messenger
          </span>
        </a>
      </div>

      {/* Main Toggle Button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={`flex items-center justify-center w-14 h-14 rounded-full shadow-[0_4px_20px_rgba(37,211,102,0.4)] transition-all duration-300 hover:scale-110 ${isExpanded ? 'bg-slate-700 rotate-45' : 'bg-[#25d366] animate-bounce'}`}
        aria-label="Chat options"
      >
        {isExpanded ? (
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="white">
            <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
          </svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="white">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
          </svg>
        )}
        {/* Notification dot */}
        {!isExpanded && <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>}
      </button>
    </div>
  );
};

export default SocialFloat;
