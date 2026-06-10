'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';

export interface CompanySettings {
  id: string;
  company_name: string;
  tagline: string;
  address: string;
  website: string;
  email: string;
  phone: string;
  terms_conditions: string[];
  updated_at: string;
}

const DEFAULT_SETTINGS: CompanySettings = {
  id: '00000000-0000-0000-0000-000000000001',
  company_name: 'A.S. MOBILITY PVT. LTD.',
  tagline: 'DRIVE | RENT | TRUST',
  address: 'Banasthali, Kathmandu, Nepal',
  website: 'www.asselfdrive.com',
  email: 'info@asselfdrive.com',
  phone: '+977 970-452-0781',
  terms_conditions: [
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
  ],
  updated_at: new Date().toISOString(),
};

interface CompanySettingsContextType {
  settings: CompanySettings;
  loading: boolean;
  updateSettings: (newSettings: Partial<CompanySettings>) => Promise<boolean>;
  refreshSettings: () => Promise<void>;
}

const CompanySettingsContext = createContext<CompanySettingsContextType | undefined>(undefined);

export function CompanySettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('company_settings')
        .select('*')
        .single();

      if (error) {
        console.log('Using default settings (table may not exist yet):', error.message);
        setSettings(DEFAULT_SETTINGS);
      } else if (data) {
        setSettings(data);
      }
    } catch (err) {
      console.error('Error fetching company settings:', err);
      setSettings(DEFAULT_SETTINGS);
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = async (newSettings: Partial<CompanySettings>): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('company_settings')
        .update(newSettings)
        .eq('id', settings.id);

      if (error) throw error;

      setSettings(prev => ({ ...prev, ...newSettings }));
      return true;
    } catch (err) {
      console.error('Error updating company settings:', err);
      return false;
    }
  };

  const refreshSettings = async () => {
    setLoading(true);
    await fetchSettings();
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  return (
    <CompanySettingsContext.Provider value={{ settings, loading, updateSettings, refreshSettings }}>
      {children}
    </CompanySettingsContext.Provider>
  );
}

export function useCompanySettings() {
  const context = useContext(CompanySettingsContext);
  if (!context) {
    // Return default settings if used outside provider
    return {
      settings: DEFAULT_SETTINGS,
      loading: false,
      updateSettings: async () => false,
      refreshSettings: async () => {},
    };
  }
  return context;
}

// Export default settings for static use (SSR, etc.)
export { DEFAULT_SETTINGS };
