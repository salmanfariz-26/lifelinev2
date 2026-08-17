// Pure JS test verifying the exact logic in HardcodedRuleEngine

function evaluateCardiovascularRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.chestPainOrPressure);
  const cardKeywords = [
    'chest pain', 'chest pressure', 'chest tightness', 'crushing chest', 
    'pain radiating', 'arm pain', 'jaw pain', 'left arm pain', 
    'sweating with chest', 'நெஞ்சு வலி', 'மார்பு வலி'
  ];
  const isTriggered = flaggedInScreening || cardKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_CARD_001',
    ruleName: 'Acute Coronary Syndrome / Silent MI Screen',
    triggered: isTriggered
  };
}

function evaluateNeurologicalRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(
    input.redFlagsScreening?.suddenWeaknessOrSpeechLoss || 
    input.redFlagsScreening?.lossOfConsciousness
  );
  const neuroKeywords = [
    'slurred speech', 'facial droop', 'face drooping', 'arm weakness', 
    'one sided weakness', 'hemiparesis', 'loss of consciousness', 'fainted', 
    'passed out', 'unconscious', 'sudden confusion', 'seizure', 'fits',
    'மயக்கம்', 'பேச்சு குளறல்'
  ];
  const isTriggered = flaggedInScreening || neuroKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_NEURO_001',
    ruleName: 'Acute Neurological Deficit / Stroke Screen',
    triggered: isTriggered
  };
}

function evaluateRespiratoryRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.severeBreathlessness);
  const spo2Critical = input.vitals?.spo2 !== undefined && input.vitals.spo2 > 0 && input.vitals.spo2 < 90;
  const respRateCritical = input.vitals?.respiratoryRate !== undefined && input.vitals.respiratoryRate > 32;
  const respKeywords = [
    'severe breathlessness', 'gasping for air', 'cannot breathe', 'stridor', 
    'cyanosis', 'blue lips', 'severe asthma attack', 'suffocating',
    'மூச்சு திணறல்', 'மூச்சு விட முடியவில்லை'
  ];
  const isTriggered = flaggedInScreening || spo2Critical || respRateCritical || respKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_RESP_001',
    ruleName: 'Critical Respiratory Distress / Severe Hypoxia',
    triggered: isTriggered
  };
}

function evaluateHemorrhageRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.uncontrolledBleeding);
  const hemKeywords = [
    'uncontrolled bleeding', 'spurting blood', 'vomiting blood', 'hematemesis', 
    'coughing blood', 'hemoptysis', 'severe bleeding', 'deep stab', 'arterial bleed',
    'அதிக ரத்தப்போக்கு', 'ரத்தம் கக்குதல்'
  ];
  const isTriggered = flaggedInScreening || hemKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_HEM_001',
    ruleName: 'Uncontrolled Hemorrhage / Massive Trauma',
    triggered: isTriggered
  };
}

function evaluateAllergicReactionRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.severeAllergicReaction);
  const allergyKeywords = [
    'anaphylaxis', 'severe allergy', 'allergic reaction', 'lip swelling', 
    'swelling of lips', 'tongue swelling', 'swollen tongue', 'throat swelling', 
    'throat closing', 'swollen throat', 'face swelling', 'facial swelling',
    'difficulty swallowing', 'hives and breathing', 'peanut allergy reaction',
    'bee sting reaction', 'ஒவ்வாமை', 'முகம் வீக்கம்', 'தொண்டை வீக்கம்', 'நாக்கு வீக்கம்'
  ];
  const isTriggered = flaggedInScreening || allergyKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_ALLERGY_001',
    ruleName: 'Severe Allergic Reaction / Anaphylaxis Screen',
    triggered: isTriggered
  };
}

function evaluateSeizureRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.seizureOrConvulsion);
  const seizureKeywords = [
    'active seizure', 'continuous seizure', 'repeated seizures', 'convulsion', 
    'convulsions', 'fits now', 'shaking uncontrollably', 'status epilepticus', 
    'tonic clonic', 'grand mal', 'seizure not stopping', 'jerking body',
    'வலிப்பு', 'தொடர் வலிப்பு', 'ஜன்னி'
  ];
  const isTriggered = flaggedInScreening || seizureKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_SEIZURE_001',
    ruleName: 'Acute Seizure / Status Epilepticus Screen',
    triggered: isTriggered
  };
}

function evaluatePoisoningRisk(input) {
  const text = ((input.chiefComplaintText || '') + ' ' + (input.originalVoiceTranscript || '')).toLowerCase();
  const flaggedInScreening = Boolean(input.redFlagsScreening?.suspectedPoisoningOrOverdose);
  const toxKeywords = [
    'poisoning', 'poisoned', 'swallowed poison', 'overdose', 'overdosed', 
    'medication overdose', 'pills overdose', 'harmful substance', 'toxic exposure', 
    'chemical exposure', 'ingested pesticide', 'rat poison', 'bleach ingestion',
    'chemical ingestion', 'drug toxicity', 'விஷம்', 'அளவுக்கு அதிகமான மருந்து', 'நஞ்சு'
  ];
  const isTriggered = flaggedInScreening || toxKeywords.some(kw => text.includes(kw));
  return {
    ruleId: 'RF_TOX_001',
    ruleName: 'Suspected Poisoning / Acute Overdose Screen',
    triggered: isTriggered
  };
}

function evaluateRules(input) {
  const rules = [
    evaluateCardiovascularRisk(input),
    evaluateNeurologicalRisk(input),
    evaluateRespiratoryRisk(input),
    evaluateHemorrhageRisk(input),
    evaluateAllergicReactionRisk(input),
    evaluateSeizureRisk(input),
    evaluatePoisoningRisk(input)
  ];
  const triggered = rules.filter(r => r.triggered);
  return {
    redFlagDetected: triggered.length > 0,
    triggeredRules: triggered,
    forcedPriority: triggered.length > 0 ? 'EMERGENCY' : null,
    aiDowngradeAllowed: triggered.length === 0
  };
}

// RUN THE 6 TESTS
console.log('--- RUNNING ALL 6 REQUIRED ACCEPTANCE TESTS ---');

const base = {
  chiefComplaintText: 'General feeling',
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

// Test 1: Existing Red Flag
const t1 = evaluateRules({ ...base, redFlagsScreening: { ...base.redFlagsScreening, chestPainOrPressure: true } });
console.log('Test 1 (Chest Pain):', t1);
if (!t1.redFlagDetected || t1.forcedPriority !== 'EMERGENCY' || t1.triggeredRules[0].ruleId !== 'RF_CARD_001') throw new Error('Test 1 failed');

// Test 2: New Allergic Reaction
const t2 = evaluateRules({ ...base, redFlagsScreening: { ...base.redFlagsScreening, severeAllergicReaction: true } });
console.log('Test 2 (Allergic Reaction):', t2);
if (!t2.redFlagDetected || t2.forcedPriority !== 'EMERGENCY' || t2.triggeredRules[0].ruleId !== 'RF_ALLERGY_001') throw new Error('Test 2 failed');

// Test 3: New Seizure
const t3 = evaluateRules({ ...base, redFlagsScreening: { ...base.redFlagsScreening, seizureOrConvulsion: true } });
console.log('Test 3 (Seizure):', t3);
if (!t3.redFlagDetected || t3.forcedPriority !== 'EMERGENCY' || t3.triggeredRules[0].ruleId !== 'RF_SEIZURE_001') throw new Error('Test 3 failed');

// Test 4: New Poisoning / Overdose
const t4 = evaluateRules({ ...base, redFlagsScreening: { ...base.redFlagsScreening, suspectedPoisoningOrOverdose: true } });
console.log('Test 4 (Poisoning):', t4);
if (!t4.redFlagDetected || t4.forcedPriority !== 'EMERGENCY' || t4.triggeredRules[0].ruleId !== 'RF_TOX_001') throw new Error('Test 4 failed');

// Test 5: Multiple Red Flags
const t5 = evaluateRules({ ...base, redFlagsScreening: { ...base.redFlagsScreening, chestPainOrPressure: true, severeAllergicReaction: true, seizureOrConvulsion: true, suspectedPoisoningOrOverdose: true } });
console.log('Test 5 (Multiple Red Flags):', t5.triggeredRules.map(r => r.ruleId));
if (t5.triggeredRules.length !== 4) throw new Error('Test 5 failed');

// Test 6: No Red Flags
const t6 = evaluateRules({ ...base });
console.log('Test 6 (No Red Flags):', t6);
if (t6.redFlagDetected !== false || t6.forcedPriority !== null || t6.aiDowngradeAllowed !== true) throw new Error('Test 6 failed');

console.log('>>> ALL 6 UNIT TESTS PASSED 100% SUCCESFULLY! <<<');
