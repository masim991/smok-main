import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signedInFetch } from './signedInFetch';

export const SESSION_KEY = '@SmokeTracker:supabase-auth';

const getExtra = (): any => {
  const ec = (Constants as any)?.expoConfig?.extra;
  const me = (Constants as any)?.manifestExtra;
  const legacy = (Constants as any)?.manifest?.extra;
  return ec || me || legacy || {};
};

const extra = getExtra();
const supabaseUrl: string = extra.supabaseUrl || (process.env as any)?.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey: string = extra.supabaseAnonKey || (process.env as any)?.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Avoid throwing at import time; log to help diagnose missing config
  console.warn('[Supabase] Missing supabaseUrl or supabaseAnonKey in app.json extra');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: AsyncStorage as any,
    storageKey: SESSION_KEY,
  },
  global: { fetch: signedInFetch(supabaseAnonKey, (...request) => fetch(...request)) },
});

export type SmokingZone = {
  id: string;
  title: string;
  // Official areas only, set by the administrator.
  title_en?: string | null;
  description?: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
  kind: 'booth' | 'open' | 'unknown';
  address?: string | null;
  // Date of the information, set by the administrator only.
  verified_on?: string | null;
};
