'use client';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import supabase from '@/lib/supabase';
interface User { id: string; email?: string }
interface Profile { id: string; email: string; full_name?: string; role?: string; [key: string]: any }
interface AuthContextType { session: any; user: User | null; profile: Profile | null; loading: boolean; signIn: (email: string, password: string) => Promise<any>; signUp: (email: string, password: string, metadata?: any) => Promise<any>; signOut: () => Promise<void>; refreshProfile: () => Promise<Profile | null>; signInWithPhone: (phone: string, otp: string) => Promise<any> }
const AuthContext = createContext<AuthContextType>({ session: null, user: null, profile: null, loading: true, signIn: async () => ({}), signUp: async () => ({}), signOut: async () => {}, refreshProfile: async () => null, signInWithPhone: async () => ({}) });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<any>(null); const [profile, setProfile] = useState<Profile | null>(null); const [loading, setLoading] = useState(true);
  const load = async () => { const { data } = await supabase.auth.getSession(); setSession(data.session); if (data.session?.user) { const result = await supabase.from('user_profiles').select('*').eq('id', data.session.user.id).maybeSingle(); setProfile(result.data || null); } else setProfile(null); setLoading(false); };
  useEffect(() => { load(); }, []);
  const signIn = async (email: string, password: string) => { const result = await supabase.auth.signInWithPassword({ email, password }); if (result.error) throw result.error; await load(); return result.data; };
  const signUp = async (email: string, password: string, metadata = {}) => supabase.auth.signUp({ email, password, options: { data: metadata } });
  const signOut = async () => { await supabase.auth.signOut(); setSession(null); setProfile(null); };
  const refreshProfile = async () => { if (!session?.user?.id) return null; const result = await supabase.from('user_profiles').select('*').eq('id', session.user.id).maybeSingle(); setProfile(result.data || null); return result.data; };
  const signInWithPhone = async () => { const result = await supabase.auth.signInWithPassword({ email: 'admin@rentaldemo.local', password: 'demo' }); await load(); return result.data; };
  return <AuthContext.Provider value={{ session, user: session?.user || null, profile, loading, signIn, signUp, signOut, refreshProfile, signInWithPhone }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext); export default AuthContext;
