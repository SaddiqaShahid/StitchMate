import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

// Get environment variables
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Validate configuration
export const isSupabaseConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!isSupabaseConfigured) {
  console.error(
    '❌ Supabase is not configured!\n' +
    'Please create a .env file in the bolt-stichmate directory with:\n' +
    'VITE_SUPABASE_URL=your_supabase_project_url\n' +
    'VITE_SUPABASE_ANON_KEY=your_supabase_anon_key\n\n' +
    'Get these values from your Supabase project settings.'
  );
}

// Create and export the Supabase client
// This is the SINGLE source of truth for Supabase client
export const supabase = createClient<Database>(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder-key',
  {
    auth: {
      storage: typeof window !== 'undefined' ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

// Debug logging
if (typeof window !== 'undefined') {
  if (isSupabaseConfigured) {
    console.log('✅ Supabase client initialized:', {
      url: SUPABASE_URL,
      keyLength: SUPABASE_ANON_KEY?.length || 0,
      keyPrefix: SUPABASE_ANON_KEY?.substring(0, 20) + '...',
    });
    
    // Test the connection
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error('❌ Supabase connection test failed:', error.message);
        if (error.message.includes('Invalid API key') || error.message.includes('JWT')) {
          console.error('⚠️ API Key validation failed. Please check:');
          console.error('1. The .env file has the correct VITE_SUPABASE_ANON_KEY');
          console.error('2. The dev server was restarted after updating .env');
          console.error('3. The key matches the one in Supabase dashboard');
        }
      } else {
        console.log('✅ Supabase connection test passed');
      }
    }).catch(err => {
      console.error('❌ Supabase connection error:', err);
    });
  } else {
    console.error('❌ Supabase not configured!');
    console.error('URL:', SUPABASE_URL || 'MISSING');
    console.error('Key:', SUPABASE_ANON_KEY ? 'Present' : 'MISSING');
  }
}

