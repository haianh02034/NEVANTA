import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Thiếu cấu hình Supabase (VITE_SUPABASE_URL hoặc VITE_SUPABASE_ANON_KEY). Vui lòng kiểm tra tệp .env.local.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const isUatSwitcherEnabled = (): boolean =>
  !import.meta.env.PROD &&
  String(import.meta.env.VITE_ENABLE_UAT_SWITCHER || '').toLowerCase() === 'true';

export const getUatPassword = (): string =>
  import.meta.env.PROD ? '' : (import.meta.env.VITE_UAT_PASSWORD as string | undefined) || '';
