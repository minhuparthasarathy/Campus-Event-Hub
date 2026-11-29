import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_ANON_KEY &&
  !import.meta.env.VITE_SUPABASE_URL.includes('placeholder')
);

  if (!isSupabaseConfigured) {
    console.warn(
      'Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) are not set. The app will render with placeholder values, but authentication and database queries will require configuring frontend/.env.local.'
    );
  }

  // Clear any residual mock session data
  try {
    localStorage.removeItem('campus-event-hub-mock-session');
    localStorage.removeItem('campus-event-hub-mock-events');
    localStorage.removeItem('campus-event-hub-mock-registrations');
  } catch {
    // Ignore storage access errors in restricted browser environments.
  }

  export const supabase = createClient(supabaseUrl, supabaseAnonKey);
