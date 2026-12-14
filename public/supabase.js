import { createClient } from '@supabase/supabase-js';

const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const publishableKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const supabaseConfigured = Boolean(url && publishableKey);
export const supabase = supabaseConfigured
  ? createClient(url, publishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      },
      global: { headers: { 'X-Client-Info': 'tampugyeol-web' } }
    })
  : null;

export async function checkSupabaseConnection() {
  if (!supabase) return { connected: false, reason: 'missing-config' };
  try {
    const response = await fetch(`${url}/auth/v1/health`, { headers: { apikey: publishableKey } });
    return response.ok ? { connected: true } : { connected: false, reason: 'auth-error' };
  } catch {
    return { connected: false, reason: 'network-error' };
  }
}
