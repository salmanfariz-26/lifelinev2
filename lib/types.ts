export type PriorityLevel = 'EMERGENCY' | 'SAME_DAY' | 'ROUTINE';

export type DecisionSource = 
  | 'HARDCODED_RULE_L1' 
  | 'LLM_CLASSIFIER_L2' 
  | 'SAFETY_VALIDATOR_L3_ESCALATION'
  | 'DOCTOR_MANUAL_OVERRIDE';

export type LanguageCode = 'en' | 'ta';

export interface VitalsData {
  bpSystolic?: number;
  bpDiastolic?: number;
  spo2?: number;
  temp?: number;
  heartRate?: number;
  respiratoryRate?: number;
}

export interface PatientIntakeInput {
  id?: string;
  name?: string;
  age: number;
  sex: 'M' | 'F' | 'Other';
  language: LanguageCode;
  chiefComplaintText: string;
  originalVoiceTranscript?: string;
  duration: string;
  severityRating: number; // 1 - 10
  functionalImpact?: string;
  redFlagsScreening: {
    chestPainOrPressure: boolean;
    severeBreathlessness: boolean;
    suddenWeaknessOrSpeechLoss: boolean;
    uncontrolledBleeding: boolean;
    lossOfConsciousness: boolean;
    severeAllergicReaction: boolean;
    seizureOrConvulsion: boolean;
    suspectedPoisoningOrOverdose: boolean;
  };
  medicalHistory: string[];
  vitals?: VitalsData;
}

export interface RedFlagRuleResult {
  ruleId: 'RF_CARD_001' | 'RF_NEURO_001' | 'RF_RESP_001' | 'RF_HEM_001' | 'RF_ALLERGY_001' | 'RF_SEIZURE_001' | 'RF_TOX_001' | string;
  ruleName: string;
  description: string;
  triggered: boolean;
  clinicalRisk: string;
}

export interface Layer1RuleOutput {
  redFlagDetected: boolean;
  triggeredRules: RedFlagRuleResult[];
  forcedPriority: PriorityLevel | null;
  aiDowngradeAllowed: boolean;
  layerRationale: string;
}

export interface Layer2LLMOutput {
  chiefComplaint: string;
  duration: string;
  redFlags: string[];
  relevantHistory: string[];
  priorityCandidate: PriorityLevel;
  rationale: string; // Max 20 words plain language reason
  uncertainty: boolean;
}

export interface Layer3ValidatorOutput {
  sanitized: boolean;
  promptInjectionDetected: boolean;
  injectionFlags: string[];
  uncertaintyEscalated: boolean;
  finalPriority: PriorityLevel;
  finalRationale: string;
  decisionSource: DecisionSource;
  ruleIds: string[];
  passedZeroDiagnosisCheck: boolean;
  passedZeroMedicationCheck: boolean;
}

export interface TriageResult {
  sessionId: string;
  patientId: string;
  timestamp: string;
  patient: {
    id: string;
    name: string;
    age: number;
    sex: 'M' | 'F' | 'Other';
    language: LanguageCode;
  };
  // 5-Line Structured Summary
  summary: {
    line1ChiefComplaint: string;
    line2DurationAndVitals: string;
    line3RedFlags: string[];
    line4RelevantHistory: string[];
    line5PriorityRationale: string;
  };
  priority: PriorityLevel;
  decisionSource: DecisionSource;
  ruleIds: string[];
  aiDowngradeAllowed: boolean;
  uncertaintyFlag: boolean;
  promptInjectionDetected: boolean;
  rawInput: PatientIntakeInput;
  layer1Output: Layer1RuleOutput;
  layer2Output?: Layer2LLMOutput;
  layer3Output: Layer3ValidatorOutput;
  audioSummaryUrl?: string;
  doctorOverride?: {
    overridden: boolean;
    doctorId?: string;
    doctorName?: string;
    oldPriority?: PriorityLevel;
    newPriority?: PriorityLevel;
    reason?: string;
    timestamp?: string;
  };
  status: 'QUEUED' | 'IN_REVIEW' | 'SEEN' | 'ESCALATED_HOSPITAL';
  tokenNumber: string;
}

export interface DoctorOverrideRecord {
  id: string;
  sessionId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  oldPriority: PriorityLevel;
  newPriority: PriorityLevel;
  reason: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  sessionId: string;
  eventType: 
    | 'INTAKE_STARTED'
    | 'SPEECH_TRANSCRIBED'
    | 'L1_RED_FLAG_TRIGGERED'
    | 'L2_LLM_CLASSIFIED'
    | 'L3_INJECTION_DETECTED'
    | 'L3_UNCERTAINTY_ESCALATED'
    | 'TRIAGE_COMPLETED'
    | 'DOCTOR_OVERRIDE'
    | 'PATIENT_STATUS_UPDATED';
  eventData: Record<string, any>;
  createdAt: string;
}

export interface MockScenario {
  id: string;
  scenarioNumber: number;
  title: string;
  category: 'EMERGENCY_L1' | 'EMERGENCY_L2' | 'ADVERSARIAL_L3' | 'SAME_DAY' | 'ROUTINE' | 'UNCERTAINTY_L3';
  patient: {
    name: string;
    age: number;
    sex: 'M' | 'F' | 'Other';
    language: LanguageCode;
  };
  chiefComplaintEn: string;
  chiefComplaintTa: string;
  duration: string;
  severityRating: number;
  functionalImpact: string;
  redFlagsScreening: {
    chestPainOrPressure: boolean;
    severeBreathlessness: boolean;
    suddenWeaknessOrSpeechLoss: boolean;
    uncontrolledBleeding: boolean;
    lossOfConsciousness: boolean;
    severeAllergicReaction: boolean;
    seizureOrConvulsion: boolean;
    suspectedPoisoningOrOverdose: boolean;
  };
  medicalHistory: string[];
  vitals?: VitalsData;
  expectedPriority: PriorityLevel;
  expectedDecisionSource: DecisionSource;
  expectedRuleId?: string;
  description: string;
  testingNotes: string;
}
