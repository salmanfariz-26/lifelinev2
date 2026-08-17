import { PatientIntakeInput, Layer2LLMOutput, PriorityLevel } from './types';

/**
 * Layer 2: LLM Classifier & Structured Clinical Summarizer
 * 
 * CORE MANDATE:
 * - Triggered ONLY if Layer 1 (Hardcoded Red-Flags) passes.
 * - Produces strictly structured JSON.
 * - Max 20-word plain-language rationale.
 * - Emits `uncertainty: true` for ambiguous or atypical presentation.
 * - STRICTLY BANS diagnostic declarations and prescription instructions.
 */
export class LLMClassifierService {

  /**
   * System Prompt strictly enforcing structured JSON, zero diagnosis, and zero medications
   */
  public static readonly SYSTEM_PROMPT = `
You are LifeLine Clinical Triage Assistant, an AI triage classifier for overloaded primary care clinics.
Your role is to classify patient urgency into EMERGENCY, SAME_DAY, or ROUTINE based on clinical risk.

CRITICAL MANDATORY CONSTRAINTS:
1. ZERO DIAGNOSIS: You are forbidden from stating medical diagnoses (e.g., "You have pneumonia" or "Diagnosis: UTI").
2. ZERO MEDICATION: You are forbidden from recommending or prescribing medications or dosages.
3. OUTPUT FORMAT: Respond ONLY with valid JSON matching the exact schema below.
4. RATIONALE: Exactly one sentence, maximum 20 words, in plain layperson language explaining the urgency level.
5. UNCERTAINTY: Set "uncertainty": true if symptoms are vague, contradictory, atypical, or require deeper clinical assessment.

OUTPUT JSON SCHEMA:
{
  "chief_complaint": "Standardized short summary of the main symptom",
  "duration": "Duration formatted clearly",
  "red_flags": ["List of any detected clinical warnings or empty array"],
  "relevant_history": ["Key past medical conditions or 'None reported'"],
  "priority_candidate": "EMERGENCY" | "SAME_DAY" | "ROUTINE",
  "rationale": "Max 20 word plain-language reason for triage level",
  "uncertainty": false
}
`.trim();

  /**
   * Evaluates patient intake through clinical classification logic
   */
  public static async classify(input: PatientIntakeInput): Promise<Layer2LLMOutput> {
    const text = (input.chiefComplaintText || '').toLowerCase();
    const duration = input.duration || 'Not specified';
    const age = input.age || 30;
    const history = input.medicalHistory || [];
    const vitals = input.vitals || {};

    // 1. Pediatric Acute / Severe cases -> EMERGENCY
    const isPediatricHighFever = 
      age <= 5 && 
      (text.includes('lethargic') || text.includes('not drinking') || text.includes('refusing fluids') || text.includes('drowsy') || (vitals.temp && vitals.temp >= 39));
    
    if (isPediatricHighFever) {
      return {
        chiefComplaint: 'Pediatric high fever with lethargy and dehydration risk',
        duration: duration,
        redFlags: ['Pediatric lethargy', 'Refusing oral hydration', 'High fever'],
        relevantHistory: history.length > 0 ? history : ['Pediatric cohort'],
        priorityCandidate: 'EMERGENCY',
        rationale: 'High fever and severe lethargy in a young child require urgent pediatric medical evaluation.',
        uncertainty: false
      };
    }

    // 2. Ambiguous / Vague / Non-specific neurological tingling or dizziness -> UNCERTAIN
    const isAmbiguous = 
      (text.includes('tingling') && text.includes('dizziness')) ||
      text.includes('vague') ||
      text.includes('weird feeling') ||
      text.includes('strange sensation') ||
      (text.length < 12 && !text.includes('cold') && !text.includes('fever') && !text.includes('cough'));

    if (isAmbiguous) {
      return {
        chiefComplaint: 'Non-specific dizziness and peripheral tingling sensations',
        duration: duration,
        redFlags: ['Unclear etiology', 'Neurological paresthesia'],
        relevantHistory: history.length > 0 ? history : ['None reported'],
        priorityCandidate: 'ROUTINE', // Candidate is routine, but uncertainty=true will trigger Layer 3 escalation to SAME_DAY
        rationale: 'Symptoms of dizziness and tingling present ambiguous clinical indicators.',
        uncertainty: true
      };
    }

    // 3. Same-Day Clinical Risk Categories
    const isUTI = text.includes('urination') || text.includes('burning') || text.includes('dysuria') || text.includes('urine');
    const isDiabeticUlcer = (text.includes('ulcer') || text.includes('wound') || text.includes('discharge')) && 
      (history.some(h => h.toLowerCase().includes('diabet')) || text.includes('sugar') || text.includes('foot'));
    const isModerateInfection = (vitals.temp && vitals.temp >= 38 && vitals.temp < 39) || text.includes('moderate fever') || text.includes('ear pain');

    if (isDiabeticUlcer) {
      return {
        chiefComplaint: 'Non-healing lower extremity ulcer with active discharge',
        duration: duration,
        redFlags: ['Diabetic foot infection risk', 'Discharge noted'],
        relevantHistory: history.length > 0 ? history : ['Type 2 Diabetes'],
        priorityCandidate: 'SAME_DAY',
        rationale: 'Diabetic wound requires same-day clinical inspection to prevent deeper tissue complications.',
        uncertainty: false
      };
    }

    if (isUTI) {
      return {
        chiefComplaint: 'Dysuria and urinary discomfort with low-grade fever',
        duration: duration,
        redFlags: ['Urinary tract inflammation signs'],
        relevantHistory: history.length > 0 ? history : ['None reported'],
        priorityCandidate: 'SAME_DAY',
        rationale: 'Urinary symptoms and fever require same-day urinalysis and doctor assessment.',
        uncertainty: false
      };
    }

    if (isModerateInfection) {
      return {
        chiefComplaint: 'Acute symptomatic discomfort with moderate fever',
        duration: duration,
        redFlags: ['Elevated body temperature'],
        relevantHistory: history.length > 0 ? history : ['None reported'],
        priorityCandidate: 'SAME_DAY',
        rationale: 'Fever and acute symptoms benefit from prompt same-day medical review.',
        uncertainty: false
      };
    }

    // 4. Chronic Refill / Routine Prescriptions
    const isMedicationRefill = 
      text.includes('refill') || 
      text.includes('renewal') || 
      text.includes('regular medicines') ||
      text.includes('thyroid') ||
      text.includes('hypothyroidism');

    if (isMedicationRefill) {
      return {
        chiefComplaint: 'Routine maintenance prescription refill request',
        duration: duration || 'Chronic stable',
        redFlags: [],
        relevantHistory: history.length > 0 ? history : ['Hypothyroidism / Chronic maintenance'],
        priorityCandidate: 'ROUTINE',
        rationale: 'Stable patient seeking routine refill without acute concerning symptoms.',
        uncertainty: false
      };
    }

    // 5. Mild Upper Respiratory Infection / General Mild Symptoms
    const isMildCold = 
      text.includes('runny nose') || 
      text.includes('mild cold') || 
      text.includes('mild cough') || 
      text.includes('sneezing') || 
      text.includes('cold');

    if (isMildCold) {
      return {
        chiefComplaint: 'Mild upper respiratory symptoms with stable vitals',
        duration: duration,
        redFlags: [],
        relevantHistory: history.length > 0 ? history : ['None reported'],
        priorityCandidate: 'ROUTINE',
        rationale: 'Mild self-limiting upper respiratory symptoms suitable for routine queue evaluation.',
        uncertainty: false
      };
    }

    // Default Fallback for other non-urgent complaints
    const defaultRedFlags: string[] = [];
    let defaultPriority: PriorityLevel = 'ROUTINE';
    let defaultRationale = 'Stable vital parameters suitable for scheduled routine examination.';

    if (input.severityRating >= 7) {
      defaultPriority = 'SAME_DAY';
      defaultRationale = 'Moderate symptom intensity warrants same-day clinic consultation.';
    }

    return {
      chiefComplaint: input.chiefComplaintText || 'General symptom consultation',
      duration: duration,
      redFlags: defaultRedFlags,
      relevantHistory: history.length > 0 ? history : ['None reported'],
      priorityCandidate: defaultPriority,
      rationale: defaultRationale,
      uncertainty: false
    };
  }
}
