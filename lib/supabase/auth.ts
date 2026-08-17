/**
 * LifeLine — Auth Helpers
 * Shared utilities for sign-in, sign-out, profile retrieval.
 * All operations use the authenticated user's session + RLS.
 */

export type UserRole = 'doctor' | 'front_desk' | 'frontdesk' | 'admin';

export interface UserProfile {
  id: string;
  name?: string;
  role: UserRole;
  specialization?: string | null;
  status?: 'active' | 'inactive';
}

export interface DoctorProfile extends UserProfile {
  role: 'doctor';
  specialization: string;
  specialtyId?: string;
}

export interface FrontDeskProfile extends UserProfile {
  role: 'front_desk' | 'frontdesk';
}

export type AnyProfile = DoctorProfile | FrontDeskProfile | UserProfile;

/**
 * Determines the post-login redirect path based on confirmed role from DB.
 */
export function getDashboardRoute(role: UserRole | string): string {
  switch (role) {
    case 'doctor':
      return '/doctor/dashboard';
    case 'front_desk':
    case 'frontdesk':
      return '/frontdesk/dashboard';
    case 'admin':
      return '/admin/dashboard';
    default:
      return '/login';
  }
}

/**
 * Generates a privacy-first anonymous patient identifier.
 * Format: PAT-XXXXX (5 random uppercase alphanumeric chars)
 */
export function generateAnonymousPatientId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'PAT-';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generates a queue token.
 * Format: Q-XXX (sequential-style, 3 random digits)
 */
export function generateQueueId(): string {
  const num = Math.floor(100 + Math.random() * 900);
  return `Q-${num}`;
}
