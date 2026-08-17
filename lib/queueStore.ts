/**
 * LifeLine — Shared Patient Queue Store
 *
 * Uses localStorage as a lightweight cross-page bridge so that patients
 * submitted via the Patient Intake page are immediately visible on the
 * Doctor Dashboard, even across navigation events.
 *
 * Architecture note: This intentionally uses NO external state library.
 * It follows the existing "AI assists, Rules protect, Doctors decide" principle
 * by acting purely as a persistence adapter — it never modifies triage data.
 */

import { TriageResult } from './types';

const STORAGE_KEY = 'lifeline_patient_queue_v1';

/**
 * Returns all dynamically submitted patients from the browser's localStorage.
 * Safe to call server-side (returns [] in non-browser environments).
 */
export function getPersistedQueue(): TriageResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as TriageResult[];
  } catch {
    return [];
  }
}

/**
 * Persists a newly triaged patient to the shared queue store.
 * Deduplicates by sessionId — safe to call multiple times with the same result.
 */
export function addToPersistedQueue(result: TriageResult): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getPersistedQueue();
    const alreadyExists = current.some(p => p.sessionId === result.sessionId);
    if (!alreadyExists) {
      const updated = [result, ...current];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (e) {
    console.warn('LifeLine queueStore: Failed to persist patient record.', e);
  }
}

/**
 * Removes a specific patient case from the shared persisted queue by sessionId or patientId.
 */
export function removeFromPersistedQueue(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getPersistedQueue();
    const updated = current.filter(p => p.sessionId !== id && p.patientId !== id && p.patient?.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('LifeLine queueStore: Failed to remove patient record.', e);
  }
}

/**
 * Clears only dynamically submitted patients (does NOT affect mock seed data).
 * Called when explicitly resetting the demo queue.
 */
export function clearPersistedQueue(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('LifeLine queueStore: Failed to clear queue.', e);
  }
}
