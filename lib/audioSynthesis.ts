import { TriageResult } from './types';

/**
 * 30-Second Synthetic Audio Case Briefing Generator
 * Rapid auditory scanner for overloaded clinic doctors
 */
export class AudioSynthesisService {

  /**
   * Builds clinical briefing script for speech synthesis
   */
  public static generateBriefingScript(patient: TriageResult): string {
    const p = patient.patient;
    const s = patient.summary;
    const priorityLabel = patient.priority.replace('_', ' ');
    const sourceLabel = patient.decisionSource === 'HARDCODED_RULE_L1' 
      ? 'Hardcoded Red Flag Rule' 
      : patient.decisionSource === 'SAFETY_VALIDATOR_L3_ESCALATION'
      ? 'Safety Validator Escalation'
      : 'AI Classifier';

    const redFlagsText = s.line3RedFlags.length > 0 && s.line3RedFlags[0] !== 'None detected'
      ? `Red flags flagged: ${s.line3RedFlags.join(', ')}.`
      : 'No acute red flags detected.';

    const script = `
      Case Briefing for ${p.name}, age ${p.age}, ${p.sex === 'M' ? 'male' : p.sex === 'F' ? 'female' : 'patient'}.
      Assigned Priority: ${priorityLabel}, determined by ${sourceLabel}.
      Chief complaint: ${s.line1ChiefComplaint}.
      Timeline and vitals: ${s.line2DurationAndVitals}.
      ${redFlagsText}
      Relevant history: ${s.line4RelevantHistory.join(', ')}.
      Clinical Rationale: ${s.line5PriorityRationale}.
    `.replace(/\s+/g, ' ').trim();

    return script;
  }

  /**
   * Plays the briefing script via Web Speech API
   */
  public static playCaseBriefing(
    patient: TriageResult, 
    onEnd?: () => void,
    onError?: (err: any) => void
  ): SpeechSynthesisUtterance | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onError) onError(new Error('Speech Synthesis not supported in this browser.'));
      return null;
    }

    window.speechSynthesis.cancel(); // Cancel any ongoing speech

    const text = this.generateBriefingScript(patient);
    const utterance = new SpeechSynthesisUtterance(text);
    
    utterance.rate = 1.05; // Slightly faster for efficient 30s clinician scan
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    if (onEnd) {
      utterance.onend = () => onEnd();
    }
    if (onError) {
      utterance.onerror = (e) => onError(e);
    }

    window.speechSynthesis.speak(utterance);
    return utterance;
  }

  /**
   * Stops any active speech synthesis
   */
  public static stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Pauses active speech synthesis
   */
  public static pause(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
  }

  /**
   * Resumes active speech synthesis
   */
  public static resume(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  }
}
