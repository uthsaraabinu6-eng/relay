import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://wuhjhvyhswltkacgkbsm.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_UvFQlE8VhcM2-nmnWOHUFg_xmYKpAoi';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
