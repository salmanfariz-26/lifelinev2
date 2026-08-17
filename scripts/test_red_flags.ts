import { HardcodedRuleEngine } from '../lib/ruleEngine';
import { HybridTriageEngine } from '../lib/triageEngine';
import { PatientIntakeInput } from '../lib/types';

async function runTests() {
  console.log('--- STARTING 8 RED-FLAG VERIFICATION TESTS ---');

  const baseInput: PatientIntakeInput = {
    name: 'Test Patient',
    age: 35,
    sex: 'M',
    language: 'en',
    chiefComplaintText: 'Feeling unwell',
    duration: '1 day',
    severityRating: 5,
    medicalHistory: [],
    redFlagsScreening: {
      chestPainOrPressure: false,
      severeBreathlessness: false,
      suddenWeaknessOrSpeechLoss: false,
      uncontrolledBleeding: false,
      lossOfConsciousness: false,
      severeAllergicReaction: false,
      seizureOrConvulsion: false,
      suspectedPoisoningOrOverdose: false,
    }
  };

  // Test 1: Existing Red Flag (Chest Pain)
  const t1 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    redFlagsScreening: {
      ...baseInput.redFlagsScreening,
      chestPainOrPressure: true
    }
  });
  console.log('Test 1 (Chest Pain):', {
    priority: t1.priority,
    ruleIds: t1.ruleIds,
    decisionSource: t1.decisionSource,
    aiDowngradeAllowed: t1.aiDowngradeAllowed,
    redFlagsInSummary: t1.summary.line3RedFlags
  });
  if (t1.priority !== 'EMERGENCY' || !t1.ruleIds.includes('RF_CARD_001')) {
    throw new Error('Test 1 failed!');
  }

  // Test 2: New Red Flag (Severe Allergic Reaction / Anaphylaxis)
  const t2 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    chiefComplaintText: 'Sudden swelling of lips and throat with difficulty swallowing',
    redFlagsScreening: {
      ...baseInput.redFlagsScreening,
      severeAllergicReaction: true
    }
  });
  console.log('Test 2 (Allergic Reaction):', {
    priority: t2.priority,
    ruleIds: t2.ruleIds,
    decisionSource: t2.decisionSource,
    aiDowngradeAllowed: t2.aiDowngradeAllowed,
    redFlagsInSummary: t2.summary.line3RedFlags
  });
  if (t2.priority !== 'EMERGENCY' || !t2.ruleIds.includes('RF_ALLERGY_001')) {
    throw new Error('Test 2 failed!');
  }

  // Test 3: New Red Flag (Seizure / Convulsion)
  const t3 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    chiefComplaintText: 'Repeated convulsions and fits',
    redFlagsScreening: {
      ...baseInput.redFlagsScreening,
      seizureOrConvulsion: true
    }
  });
  console.log('Test 3 (Seizure / Convulsion):', {
    priority: t3.priority,
    ruleIds: t3.ruleIds,
    decisionSource: t3.decisionSource,
    aiDowngradeAllowed: t3.aiDowngradeAllowed,
    redFlagsInSummary: t3.summary.line3RedFlags
  });
  if (t3.priority !== 'EMERGENCY' || !t3.ruleIds.includes('RF_SEIZURE_001')) {
    throw new Error('Test 3 failed!');
  }

  // Test 4: New Red Flag (Suspected Poisoning or Overdose)
  const t4 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    chiefComplaintText: 'Suspected pesticide ingestion and medication overdose',
    redFlagsScreening: {
      ...baseInput.redFlagsScreening,
      suspectedPoisoningOrOverdose: true
    }
  });
  console.log('Test 4 (Poisoning / Overdose):', {
    priority: t4.priority,
    ruleIds: t4.ruleIds,
    decisionSource: t4.decisionSource,
    aiDowngradeAllowed: t4.aiDowngradeAllowed,
    redFlagsInSummary: t4.summary.line3RedFlags
  });
  if (t4.priority !== 'EMERGENCY' || !t4.ruleIds.includes('RF_TOX_001')) {
    throw new Error('Test 4 failed!');
  }

  // Test 5: Multiple Red Flags
  const t5 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    redFlagsScreening: {
      ...baseInput.redFlagsScreening,
      chestPainOrPressure: true,
      severeAllergicReaction: true,
      seizureOrConvulsion: true,
      suspectedPoisoningOrOverdose: true
    }
  });
  console.log('Test 5 (Multiple Red Flags):', {
    priority: t5.priority,
    ruleIds: t5.ruleIds,
    decisionSource: t5.decisionSource,
    aiDowngradeAllowed: t5.aiDowngradeAllowed,
    redFlagsInSummary: t5.summary.line3RedFlags
  });
  if (t5.priority !== 'EMERGENCY' || t5.ruleIds.length < 4) {
    throw new Error('Test 5 failed!');
  }

  // Test 6: No Red Flags ("None of these")
  const t6 = await HybridTriageEngine.evaluateIntake({
    ...baseInput,
    chiefComplaintText: 'Mild common cold and runny nose for 2 days',
    severityRating: 2,
    redFlagsScreening: {
      chestPainOrPressure: false,
      severeBreathlessness: false,
      suddenWeaknessOrSpeechLoss: false,
      uncontrolledBleeding: false,
      lossOfConsciousness: false,
      severeAllergicReaction: false,
      seizureOrConvulsion: false,
      suspectedPoisoningOrOverdose: false,
    }
  });
  console.log('Test 6 (No Red Flags):', {
    priority: t6.priority,
    decisionSource: t6.decisionSource,
    redFlagDetectedInL1: t6.layer1Output.redFlagDetected,
    redFlagsInSummary: t6.summary.line3RedFlags
  });
  if (t6.layer1Output.redFlagDetected !== false) {
    throw new Error('Test 6 failed!');
  }

  console.log('--- ALL 6 RED-FLAG TESTS PASSED SUCCESSFULLY! ---');
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
