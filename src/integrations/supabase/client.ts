import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL!;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    // Use implicit flow so that verifyOtp() makes a direct POST to /auth/v1/verify
    // without a PKCE code-verifier exchange. PKCE (the default) hangs on email OTP
    // verification in SPA flows because the code-verifier round-trip may never complete.
    flowType: 'implicit',
  },
});