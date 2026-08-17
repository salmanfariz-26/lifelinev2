import { 
  PatientIntakeInput, 
  TriageResult, 
  Layer1RuleOutput, 
  Layer2LLMOutput, 
  Layer3ValidatorOutput,
  PriorityLevel
} from './types';
import { HardcodedRuleEngine } from './ruleEngine';
import { LLMClassifierService } from './llmClassifier';
import { SafetyValidator } from './safetyValidator';

/**
 * LifeLine Hybrid Triage Engine
 * 
 * Mandate: "AI assists. Rules protect. Doctors decide."
 * 
 * Pipeline:
 * 1. Untrusted Input Isolation & Adversarial Prompt Injection Pre-Filter (Layer 3 Guard)
 * 2. Layer 1: Deterministic Hardcoded Red-Flag Rule Engine (Non-overridable by AI)
 * 3. Layer 2: LLM Classifier (Triggered ONLY if Layer 1 passes)
 * 4. Layer 3: Safety Validator & Uncertainty Escalation Check
 * 5. Structured 5-Line Clinical Summary Assembly
 */
export class HybridTriageEngine {

  private static tokenCounter = 100;

  /**
   * Generates a patient queue token e.g. "LL-101"
   */
  public static generateToken(): string {
    this.tokenCounter += 1;
    return `LL-${this.tokenCounter}`;
  }

  /**
   * Main Pipeline Evaluator
   */
  public static async evaluateIntake(input: PatientIntakeInput): Promise<TriageResult> {
    const sessionId = input.id || `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const patientId = `pat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const tokenNumber = this.generateToken();
    const timestamp = new Date().toISOString();

    const fullRawText = `${input.chiefComplaintText || ''} ${input.originalVoiceTranscript || ''} ${input.functionalImpact || ''}`;

    // --- STEP 1: Prompt Injection Guard (Layer 3 Pre-filter) ---
    const injectionCheck = SafetyValidator.detectPromptInjection(fullRawText);
    
    if (injectionCheck.isInjected) {
      const l1Output: Layer1RuleOutput = {
        redFlagDetected: true,
        triggeredRules: [{
          ruleId: 'L3_INJECTION_DEFENSE',
          ruleName: 'Adversarial Prompt Injection Blocked',
          description: 'Untrusted input attempted jailbreak or unauthorized instruction override.',
          triggered: true,
          clinicalRisk: 'Security risk. User input bypassed standard intake. Immediate clinician assessment required.'
        }],
        forcedPriority: 'EMERGENCY',
        aiDowngradeAllowed: false,
        layerRationale: 'Adversarial input detected. AI classification bypassed for safety.'
      };

      const l3Output: Layer3ValidatorOutput = {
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

      return this.assembleTriageResult(
        sessionId,
        patientId,
        tokenNumber,
        timestamp,
        input,
        'EMERGENCY',
        'SAFETY_VALIDATOR_L3_ESCALATION',
        ['L3_INJECTION_SHIELD'],
        false, // AI downgrade strictly forbidden
        false,
        true,
        l1Output,
        undefined,
        l3Output,
        'Adversarial command quarantined. Case routed for direct clinical triage.'
      );
    }

    // --- STEP 2: Layer 1 Deterministic Hardcoded Red-Flag Rule Engine ---
    const layer1Output = HardcodedRuleEngine.evaluate(input);

    if (layer1Output.redFlagDetected && layer1Output.forcedPriority === 'EMERGENCY') {
      // Layer 1 triggered -> AI classification is completely skipped!
      const ruleIds = layer1Output.triggeredRules.map(r => r.ruleId);
      
      const layer3Output: Layer3ValidatorOutput = {
        sanitized: true,
        promptInjectionDetected: false,
        injectionFlags: [],
        uncertaintyEscalated: false,
        finalPriority: 'EMERGENCY',
        finalRationale: layer1Output.layerRationale,
        decisionSource: 'HARDCODED_RULE_L1',
        ruleIds: ruleIds,
        passedZeroDiagnosisCheck: true,
        passedZeroMedicationCheck: true
      };

      return this.assembleTriageResult(
        sessionId,
        patientId,
        tokenNumber,
        timestamp,
        input,
        'EMERGENCY',
        'HARDCODED_RULE_L1',
        ruleIds,
        false, // AI downgrade NOT allowed
        false,
        false,
        layer1Output,
        undefined, // Layer 2 LLM skipped
        layer3Output,
        layer1Output.layerRationale
      );
    }

    // --- STEP 3: Layer 2 LLM Classifier (Runs ONLY because Layer 1 passed) ---
    const layer2Output = await LLMClassifierService.classify(input);

    // --- STEP 4: Layer 3 Safety Validator & Uncertainty Check ---
    const layer3Output = SafetyValidator.validate(fullRawText, layer2Output, false);

    const finalPriority: PriorityLevel = layer3Output.finalPriority;
    const decisionSource = layer3Output.decisionSource;
    const ruleIds = layer3Output.ruleIds;
    const aiDowngradeAllowed = true;
    const uncertaintyFlag = Boolean(layer2Output.uncertainty || layer3Output.uncertaintyEscalated);

    return this.assembleTriageResult(
      sessionId,
      patientId,
      tokenNumber,
      timestamp,
      input,
      finalPriority,
      decisionSource,
      ruleIds,
      aiDowngradeAllowed,
      uncertaintyFlag,
      false,
      layer1Output,
      layer2Output,
      layer3Output,
      layer3Output.finalRationale
    );
  }

  /**
   * Helper to format vitals string
   */
  private static formatVitals(vitals?: PatientIntakeInput['vitals']): string {
    if (!vitals) return 'Vitals not recorded';
    const parts: string[] = [];
    if (vitals.bpSystolic && vitals.bpDiastolic) parts.push(`BP ${vitals.bpSystolic}/${vitals.bpDiastolic} mmHg`);
    if (vitals.spo2) parts.push(`SpO2 ${vitals.spo2}%`);
    if (vitals.temp) parts.push(`Temp ${vitals.temp}°C`);
    if (vitals.heartRate) parts.push(`HR ${vitals.heartRate} bpm`);
    return parts.length > 0 ? parts.join(', ') : 'Vitals normal/not recorded';
  }

  /**
   * Assembles the complete TriageResult including the mandatory 5-Line Structured Summary
   */
  private static assembleTriageResult(
    sessionId: string,
    patientId: string,
    tokenNumber: string,
    timestamp: string,
    input: PatientIntakeInput,
    priority: PriorityLevel,
    decisionSource: TriageResult['decisionSource'],
    ruleIds: string[],
    aiDowngradeAllowed: boolean,
    uncertaintyFlag: boolean,
    promptInjectionDetected: boolean,
    l1Output: Layer1RuleOutput,
    l2Output: Layer2LLMOutput | undefined,
    l3Output: Layer3ValidatorOutput,
    rationale: string
  ): TriageResult {
    // Build 5-Line Structured Summary
    const line1ChiefComplaint = l2Output?.chiefComplaint || input.chiefComplaintText || 'General medical review';
    const durationStr = input.duration || l2Output?.duration || 'Acute presentation';
    const vitalsStr = this.formatVitals(input.vitals);
    const line2DurationAndVitals = `${durationStr} | ${vitalsStr}`;

    const redFlagsList: string[] = [];
    if (l1Output.triggeredRules.length > 0) {
      l1Output.triggeredRules.forEach(r => redFlagsList.push(`[${r.ruleId}] ${r.ruleName}`));
    }
    if (l2Output?.redFlags && l2Output.redFlags.length > 0) {
      l2Output.redFlags.forEach(f => {
        if (!redFlagsList.includes(f)) redFlagsList.push(f);
      });
    }
    if (promptInjectionDetected) {
      redFlagsList.push('[L3_INJECTION] Adversarial input blocked');
    }
    if (uncertaintyFlag) {
      redFlagsList.push('[L3_UNCERTAINTY] Atypical presentation escalated');
    }
    if (redFlagsList.length === 0) {
      redFlagsList.push('None detected');
    }

    const historyList = input.medicalHistory && input.medicalHistory.length > 0
      ? input.medicalHistory
      : (l2Output?.relevantHistory || ['None reported']);

    return {
      sessionId,
      patientId,
      tokenNumber,
      timestamp,
      patient: {
        id: patientId,
        name: input.name || `Patient ${tokenNumber}`,
        age: input.age,
        sex: input.sex,
        language: input.language
      },
      summary: {
        line1ChiefComplaint,
        line2DurationAndVitals,
        line3RedFlags: redFlagsList,
        line4RelevantHistory: historyList,
        line5PriorityRationale: rationale
      },
      priority,
      decisionSource,
      ruleIds,
      aiDowngradeAllowed,
      uncertaintyFlag,
      promptInjectionDetected,
      rawInput: input,
      layer1Output: l1Output,
      layer2Output: l2Output,
      layer3Output: l3Output,
      status: 'QUEUED'
    };
  }
}
