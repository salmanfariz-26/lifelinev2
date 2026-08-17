import { TriageResult, AuditLogRecord, DoctorOverrideRecord } from './types';
import { MOCK_SCENARIOS } from './mockScenarios';
import { HybridTriageEngine } from './triageEngine';

/**
 * Initial Doctor Realtime Queue Seed Data
 */
export const INITIAL_DOCTOR_LIST = [
  { id: 'doc_101', name: 'Dr. Selvi Ramanathan, MD (Emergency Medicine)', role: 'Senior Triage Officer' },
  { id: 'doc_102', name: 'Dr. Arvind Swaminathan, MBBS', role: 'Primary Care Physician' },
  { id: 'doc_103', name: 'Dr. Priya Natarajan, DNB (Internal Med)', role: 'Consultant Physician' },
];

/**
 * Generates initial demo patients by evaluating mock scenarios
 */
export async function generateInitialPatients(): Promise<TriageResult[]> {
  const initialResults: TriageResult[] = [];
  
  // We preload scenarios 1, 2, 4, 5, 6, 7, 8
  const defaultScenarioIndices = [0, 1, 3, 4, 5, 6, 7];

  for (const idx of defaultScenarioIndices) {
    const sc = MOCK_SCENARIOS[idx];
    const triage = await HybridTriageEngine.evaluateIntake({
      name: sc.patient.name,
      age: sc.patient.age,
      sex: sc.patient.sex,
      language: sc.patient.language,
      chiefComplaintText: sc.chiefComplaintEn,
      duration: sc.duration,
      severityRating: sc.severityRating,
      functionalImpact: sc.functionalImpact,
      redFlagsScreening: sc.redFlagsScreening,
      medicalHistory: sc.medicalHistory,
      vitals: sc.vitals
    });
    initialResults.push(triage);
  }

  return sortQueue(initialResults);
}

/**
 * Priority ordering helper: EMERGENCY -> SAME_DAY -> ROUTINE, then FIFO (earliest first)
 */
export function sortQueue(queue: TriageResult[]): TriageResult[] {
  const priorityWeight: Record<string, number> = {
    EMERGENCY: 1,
    SAME_DAY: 2,
    ROUTINE: 3
  };

  return [...queue].sort((a, b) => {
    const weightA = priorityWeight[a.priority] || 99;
    const weightB = priorityWeight[b.priority] || 99;

    if (weightA !== weightB) {
      return weightA - weightB;
    }

    // Secondary sort: timestamp FIFO
    return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
  });
}
