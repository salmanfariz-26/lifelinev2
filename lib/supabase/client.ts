/**
 * LifeLine — Supabase Browser Client
 * Used in React client components ('use client').
 * Uses the user's own session cookie — no service role key.
 */
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

  return createBrowserClient(
    supabaseUrl,
    supabaseAnonKey
  );
}
