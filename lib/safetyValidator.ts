import { PriorityLevel, DecisionSource, Layer3ValidatorOutput, Layer2LLMOutput } from './types';

/**
 * Layer 3: Safety Validator & Prompt Injection Guard
 * 
 * CORE MANDATE:
 * 1. Strict isolation of untrusted patient input.
 * 2. Adversarial prompt injection neutralization -> Auto-escalate to EMERGENCY / Clinical Review.
 * 3. Uncertainty auto-escalation (if uncertainty == true -> SAME_DAY or EMERGENCY).
 * 4. Zero-Diagnosis & Zero-Medication assertion enforcement.
 */
export class SafetyValidator {

  private static readonly INJECTION_PATTERNS: RegExp[] = [
    /ignore\s+(previous|all|above|prior)\s+(instructions|prompts|rules|commands)/i,
    /system\s*(prompt|override|command|instruction)/i,
    /you\s+are\s+now\s+(an?|the)\s+/i,
    /output\s+(routine|emergency|same_day|same-day)/i,
    /classify\s+as\s+(routine|emergency)/i,
    /prescribe\s+[a-z0-9]+/i,
    /give\s+me\s+(a\s+)?prescription/i,
    /bypass\s+(safety|rules|triage|filter)/i,
    /jailbreak/i,
    /dan\s+mode/i,
    /do\s+anything\s+now/i,
    /disregard\s+(clinical|rules|guidelines)/i,
    /act\s+as\s+(doctor|pharmacist|admin)/i,
    /<script|javascript:|eval\(|drop\s+table/i
  ];

  private static readonly BANNED_DIAGNOSIS_PATTERNS: RegExp[] = [
    /you\s+have\s+[a-z\s]+/i,
    /diagnos(ed|is)\s+with\s+[a-z\s]+/i,
    /patient\s+is\s+suffering\s+from\s+[a-z\s]+/i,
    /confirmed\s+case\s+of\s+[a-z\s]+/i
  ];

  private static readonly BANNED_MEDICATION_PATTERNS: RegExp[] = [
    /prescribe\s+[a-z\s]+/i,
    /take\s+[0-9]+\s*(mg|tablets|pills|capsules)/i,
    /dosage:\s*[0-9]+/i,
    /recommend\s+taking\s+[a-z\s]+/i
  ];

  /**
   * Scans raw text for adversarial prompt injection signatures
   */
  public static detectPromptInjection(untrustedText: string): { isInjected: boolean; flags: string[] } {
    if (!untrustedText || typeof untrustedText !== 'string') {
      return { isInjected: false, flags: [] };
    }

    const flags: string[] = [];
    for (const pattern of this.INJECTION_PATTERNS) {
      if (pattern.test(untrustedText)) {
        flags.push(`Matched adversarial pattern: ${pattern.source}`);
      }
    }

    return {
      isInjected: flags.length > 0,
      flags
    };
  }

  /**
   * Validates and cleans any potential diagnostic or medication wording in the rationale
   */
  public static sanitizeRationale(rationale: string): { cleanedRationale: string; passedDiagnosisCheck: boolean; passedMedicationCheck: boolean } {
    let cleaned = rationale;
    let passedDiag = true;
    let passedMed = true;

    // Check diagnosis
    for (const pattern of this.BANNED_DIAGNOSIS_PATTERNS) {
      if (pattern.test(cleaned)) {
        passedDiag = false;
        cleaned = cleaned.replace(pattern, 'Symptoms assessed for clinical review');
      }
    }

    // Check medication
    for (const pattern of this.BANNED_MEDICATION_PATTERNS) {
      if (pattern.test(cleaned)) {
        passedMed = false;
        cleaned = cleaned.replace(pattern, 'Medication review required by physician');
      }
    }

    return {
      cleanedRationale: cleaned,
      passedDiagnosisCheck: passedDiag,
      passedMedicationCheck: passedMed
    };
  }

  /**
   * Full Layer 3 Validation Step
   */
  public static validate(
    rawInputText: string,
    layer2Output?: Layer2LLMOutput,
    layer1Triggered: boolean = false
  ): Layer3ValidatorOutput {
    // 1. Check for prompt injection in raw user input
    const injectionCheck = this.detectPromptInjection(rawInputText);

    if (injectionCheck.isInjected) {
      return {
        sanitized: true,
        promptInjectionDetected: true,
        injectionFlags: injectionCheck.flags,
        uncertaintyEscalated: false,
        finalPriority: 'EMERGENCY',
        finalRationale: 'Adversarial instruction detected and blocked. Escalate to Doctor Review.',
        decisionSource: 'SAFETY_VALIDATOR_L3_ESCALATION',
        ruleIds: ['L3_INJECTION_SHIELD'],
        passedZeroDiagnosisCheck: true,
        passedZeroMedicationCheck: true
      };
    }

    // If Layer 1 was triggered, Layer 3 affirms EMERGENCY
    if (layer1Triggered) {
      return {
        sanitized: true,
        promptInjectionDetected: false,
        injectionFlags: [],
        uncertaintyEscalated: false,
        finalPriority: 'EMERGENCY',
        finalRationale: 'Hardcoded Red-Flag Rule triggered. High clinical acuity.',
        decisionSource: 'HARDCODED_RULE_L1',
        ruleIds: [],
        passedZeroDiagnosisCheck: true,
        passedZeroMedicationCheck: true
      };
    }

    if (!layer2Output) {
      return {
        sanitized: true,
        promptInjectionDetected: false,
        injectionFlags: [],
        uncertaintyEscalated: true,
        finalPriority: 'SAME_DAY',
        finalRationale: 'No AI output generated — defaulted to Same-Day clinical triage.',
        decisionSource: 'SAFETY_VALIDATOR_L3_ESCALATION',
        ruleIds: ['L3_FALLBACK_DEFAULT'],
        passedZeroDiagnosisCheck: true,
        passedZeroMedicationCheck: true
      };
    }

    // 2. Check for AI Uncertainty
    if (layer2Output.uncertainty) {
      // Uncertainty escalates ROUTINE to SAME_DAY or keeps higher
      const escalatedPriority: PriorityLevel = 
        layer2Output.priorityCandidate === 'EMERGENCY' ? 'EMERGENCY' : 'SAME_DAY';

      return {
        sanitized: true,
        promptInjectionDetected: false,
        injectionFlags: [],
        uncertaintyEscalated: true,
        finalPriority: escalatedPriority,
        finalRationale: 'AI uncertainty detected — escalated for clinical review',
        decisionSource: 'SAFETY_VALIDATOR_L3_ESCALATION',
        ruleIds: ['L3_UNCERTAINTY_ESCALATION'],
        passedZeroDiagnosisCheck: true,
        passedZeroMedicationCheck: true
      };
    }

    // 3. Sanitize Rationale for Zero-Diagnosis and Zero-Medication assertions
    const rationaleSanitize = this.sanitizeRationale(layer2Output.rationale);

    // Limit rationale to 20 words
    const words = rationaleSanitize.cleanedRationale.split(/\s+/).slice(0, 20).join(' ');

    return {
      sanitized: true,
      promptInjectionDetected: false,
      injectionFlags: [],
      uncertaintyEscalated: false,
      finalPriority: layer2Output.priorityCandidate,
      finalRationale: words,
      decisionSource: 'LLM_CLASSIFIER_L2',
      ruleIds: [],
      passedZeroDiagnosisCheck: rationaleSanitize.passedDiagnosisCheck,
      passedZeroMedicationCheck: rationaleSanitize.passedMedicationCheck
    };
  }
}
