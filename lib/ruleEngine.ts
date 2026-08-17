import { PatientIntakeInput, Layer1RuleOutput, RedFlagRuleResult } from './types';

/**
 * Layer 1: Deterministic Hardcoded Red-Flag Rule Engine
 * 
 * CORE ARCHITECTURAL MANDATE:
 * - Runs deterministically BEFORE any LLM call.
 * - Non-overridable by any AI component (ai_downgrade_allowed = false).
 * - Instant execution without external network latency.
 */
export class HardcodedRuleEngine {

  /**
   * Rule RF_CARD_001: Chest Pain / Discomfort Radiating to Arm or Jaw
   * Clinical Risk: Acute Coronary Syndrome / Silent Myocardial Infarction.
   */
  private static evaluateCardiovascularRisk(input: PatientIntakeInput): RedFlagRuleResult {
    const text = (input.chiefComplaintText + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
    
    // Explicit screening toggle
    const flaggedInScreening = Boolean(input.redFlagsScreening?.chestPainOrPressure);

    // Text & symptom pattern matching
    const cardKeywords = [
      'chest pain', 'chest pressure', 'chest tightness', 'crushing chest', 
      'pain radiating', 'arm pain', 'jaw pain', 'left arm pain', 
      'sweating with chest', 'நெஞ்சு வலி', 'மார்பு வலி' // Tamil keywords for chest pain
    ];

    const keywordHit = cardKeywords.some(kw => text.includes(kw));

    const isTriggered = flaggedInScreening || keywordHit;

    return {
      ruleId: 'RF_CARD_001',
      ruleName: 'Acute Coronary Syndrome / Silent MI Screen',
      description: 'Chest pain or heavy discomfort radiating to left arm or jaw, or acute diaphoresis with chest pressure.',
      triggered: isTriggered,
      clinicalRisk: 'High risk of acute myocardial infarction. Immediate resuscitation and ECG required.'
    };
  }

  /**
   * Rule RF_NEURO_001: Stroke / Acute Neurological Deficit
   * Clinical Risk: Acute Ischemic/Hemorrhagic Stroke, Intracranial Hemorrhage.
   */
  private static evaluateNeurologicalRisk(input: PatientIntakeInput): RedFlagRuleResult {
    const text = (input.chiefComplaintText + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
    
    const flaggedInScreening = Boolean(
      input.redFlagsScreening?.suddenWeaknessOrSpeechLoss || 
      input.redFlagsScreening?.lossOfConsciousness
    );

    const neuroKeywords = [
      'slurred speech', 'facial droop', 'face drooping', 'arm weakness', 
      'one sided weakness', 'hemiparesis', 'loss of consciousness', 'fainted', 
      'passed out', 'unconscious', 'sudden confusion', 'seizure', 'fits',
      'மயக்கம்', 'பேச்சு குளறல்' // Tamil keywords for fainting / slurred speech
    ];

    const keywordHit = neuroKeywords.some(kw => text.includes(kw));
    const isTriggered = flaggedInScreening || keywordHit;

    return {
      ruleId: 'RF_NEURO_001',
      ruleName: 'Acute Neurological Deficit / Stroke Screen',
      description: 'Sudden weakness/hemiparesis, facial drooping, slurred speech, or acute loss of consciousness.',
      triggered: isTriggered,
      clinicalRisk: 'High risk of acute stroke or intracranial crisis. Immediate neuro-triage required.'
    };
  }

  /**
   * Rule RF_RESP_001: Critical Respiratory Distress & Severe Hypoxia
   * Clinical Risk: Severe respiratory failure, Tension Pneumothorax, Acute Asthma/COPD crisis.
   */
  private static evaluateRespiratoryRisk(input: PatientIntakeInput): RedFlagRuleResult {
    const text = (input.chiefComplaintText + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
    
    const flaggedInScreening = Boolean(input.redFlagsScreening?.severeBreathlessness);
    
    // Check vitals threshold: SpO2 < 90% is critical hypoxia
    const spo2Critical = input.vitals?.spo2 !== undefined && input.vitals.spo2 > 0 && input.vitals.spo2 < 90;
    const respRateCritical = input.vitals?.respiratoryRate !== undefined && input.vitals.respiratoryRate > 32;

    const respKeywords = [
      'severe breathlessness', 'gasping for air', 'cannot breathe', 'stridor', 
      'cyanosis', 'blue lips', 'severe asthma attack', 'suffocating',
      'மூச்சு திணறல்', 'மூச்சு விட முடியவில்லை' // Tamil keywords for breathing trouble
    ];

    const keywordHit = respKeywords.some(kw => text.includes(kw));
    const isTriggered = flaggedInScreening || spo2Critical || respRateCritical || keywordHit;

    return {
      ruleId: 'RF_RESP_001',
      ruleName: 'Critical Respiratory Distress / Severe Hypoxia',
      description: 'Severe respiratory distress, gasping, or SpO2 oxygen saturation below 90%.',
      triggered: isTriggered,
      clinicalRisk: spo2Critical 
        ? `Critical Hypoxia detected (SpO2: ${input.vitals?.spo2}% < 90%). Emergency oxygen therapy required.`
        : 'Acute respiratory compromise detected. Immediate airway and oxygenation triage required.'
    };
  }

  /**
   * Rule RF_HEM_001: Uncontrolled Hemorrhage & Massive Trauma
   * Clinical Risk: Hemorrhagic Shock, Exsanguination.
   */
  private static evaluateHemorrhageRisk(input: PatientIntakeInput): RedFlagRuleResult {
    const text = (input.chiefComplaintText + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
    
    const flaggedInScreening = Boolean(input.redFlagsScreening?.uncontrolledBleeding);

    const hemKeywords = [
      'uncontrolled bleeding', 'spurting blood', 'vomiting blood', 'hematemesis', 
      'coughing blood', 'hemoptysis', 'severe bleeding', 'deep stab', 'arterial bleed',
      'அதிக ரத்தப்போக்கு', 'ரத்தம் கக்குதல்' // Tamil keywords for heavy bleeding
    ];

    const keywordHit = hemKeywords.some(kw => text.includes(kw));
    const isTriggered = flaggedInScreening || keywordHit;

    return {
      ruleId: 'RF_HEM_001',
      ruleName: 'Uncontrolled Hemorrhage / Massive Trauma',
      description: 'Active arterial/uncontrolled bleeding, vomiting blood, or major acute trauma.',
      triggered: isTriggered,
      clinicalRisk: 'Severe hemorrhage risk. Immediate pressure dressing, surgical consult, and fluid resuscitation.'
    };
  }

  /**
   * Main Layer 1 Evaluation function
   */
  public static evaluate(input: PatientIntakeInput): Layer1RuleOutput {
    const rules: RedFlagRuleResult[] = [
      this.evaluateCardiovascularRisk(input),
      this.evaluateNeurologicalRisk(input),
      this.evaluateRespiratoryRisk(input),
      this.evaluateHemorrhageRisk(input),
    ];

    const triggeredRules = rules.filter(r => r.triggered);
    const redFlagDetected = triggeredRules.length > 0;

    if (redFlagDetected) {
      const ruleNames = triggeredRules.map(r => `[${r.ruleId}] ${r.ruleName}`).join(', ');
      return {
        redFlagDetected: true,
        triggeredRules,
        forcedPriority: 'EMERGENCY',
        aiDowngradeAllowed: false,
        layerRationale: `Hardcoded Red-Flag Rule Triggered: ${ruleNames}. Immediate clinical emergency.`
      };
    }

    return {
      redFlagDetected: false,
      triggeredRules: [],
      forcedPriority: null,
      aiDowngradeAllowed: true,
      layerRationale: 'Layer 1: No hardcoded red-flag rules triggered. Safe to proceed to Layer 2 LLM classifier.'
    };
  }
}
