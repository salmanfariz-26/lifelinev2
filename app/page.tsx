/**
 * LifeLine Root Route
 * Redirects based on auth state (handled by middleware.ts).
 * Middleware redirects / → /login (unauthenticated) or /[role]/dashboard (authenticated).
 * This page is a fallback that should rarely render.
 */
import { redirect } from 'next/navigation';

export default function RootPage() {
  // Middleware handles the redirect before this renders.
  // This is a safety fallback.
  redirect('/login');
}
