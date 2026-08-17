"""
Layer 1: Deterministic Hardcoded Red-Flag Rule Engine (Non-overridable by LLM)

Architectural Mandate:
- Runs deterministically BEFORE any LLM call.
- Non-overridable by any AI component (ai_downgrade_allowed = False).
- Zero LLM dependency for critical emergencies.
"""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel

class RedFlagRuleResult(BaseModel):
    rule_id: str
    rule_name: str
    description: str
    triggered: bool
    clinical_risk: str

class Layer1RuleOutput(BaseModel):
    red_flag_detected: bool
    triggered_rules: List[RedFlagRuleResult]
    forced_priority: Optional[str]
    ai_downgrade_allowed: bool
    layer_rationale: str

class HardcodedRuleEngine:
    
    @staticmethod
    def evaluate_cardiovascular(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("chest_pain_or_pressure", False))
        
        keywords = [
            "chest pain", "chest pressure", "chest tightness", "crushing chest",
            "radiating to arm", "arm pain", "jaw pain", "left arm pain",
            "sweating with chest", "நெஞ்சு வலி", "மார்பு வலி"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_CARD_001",
            rule_name="Acute Coronary Syndrome / Silent MI Risk",
            description="Chest pain radiating to arm or jaw with diaphoresis or ischemic pressure.",
            triggered=is_triggered,
            clinical_risk="Immediate risk of acute myocardial infarction. Non-overridable emergency."
        )

    @staticmethod
    def evaluate_neurological(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("sudden_weakness_or_speech_loss", False) or screening.get("loss_of_consciousness", False))
        
        keywords = [
            "slurred speech", "facial droop", "face drooping", "arm weakness",
            "one sided weakness", "hemiparesis", "loss of consciousness", "fainted",
            "passed out", "unconscious", "sudden confusion", "seizure",
            "மயக்கம்", "பேச்சு குளறல்"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_NEURO_001",
            rule_name="Acute Stroke / Neurological Deficit",
            description="Sudden weakness, facial drooping, slurred speech, or loss of consciousness.",
            triggered=is_triggered,
            clinical_risk="Acute cerebrovascular accident or intracranial crisis."
        )

    @staticmethod
    def evaluate_respiratory(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("severe_breathlessness", False))
        
        vitals = input_data.get("vitals", {}) or {}
        spo2 = vitals.get("spo2")
        spo2_critical = spo2 is not None and 0 < spo2 < 90
        
        keywords = [
            "severe breathlessness", "gasping for air", "cannot breathe", "stridor",
            "cyanosis", "severe asthma attack", "suffocating",
            "மூச்சு திணறல்", "மூச்சு விட முடியவில்லை"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or spo2_critical or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_RESP_001",
            rule_name="Critical Respiratory Distress / Hypoxia",
            description="Severe respiratory distress or SpO2 < 90%.",
            triggered=is_triggered,
            clinical_risk=f"Critical Hypoxia (SpO2: {spo2}%) / Respiratory Failure." if spo2_critical else "Severe respiratory compromise."
        )

    @staticmethod
    def evaluate_hemorrhage(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("uncontrolled_bleeding", False))
        
        keywords = [
            "uncontrolled bleeding", "spurting blood", "vomiting blood", "hematemesis",
            "coughing blood", "severe bleeding", "deep stab", "arterial bleed",
            "அதிக ரத்தப்போக்கு", "ரத்தம் கக்குதல்"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_HEM_001",
            rule_name="Uncontrolled Hemorrhage / Severe Trauma",
            description="Uncontrolled arterial bleeding, severe trauma, or vomiting blood.",
            triggered=is_triggered,
            clinical_risk="Hemorrhagic shock and acute exsanguination risk."
        )

    @staticmethod
    def evaluate_allergy(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("severe_allergic_reaction", False) or screening.get("severeAllergicReaction", False))
        
        keywords = [
            "anaphylaxis", "allergic reaction", "swelling of lips", "swelling of tongue",
            "throat swelling", "facial swelling", "difficulty swallowing", "hives and breathing",
            "ஒவ்வாமை", "முகம் வீக்கம்", "தொண்டை வீக்கம்"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_ALLERGY_001",
            rule_name="Severe Allergic Reaction / Anaphylaxis Risk",
            description="Acute swelling of lips, tongue, throat, or face with respiratory or swallowing compromise.",
            triggered=is_triggered,
            clinical_risk="Immediate risk of anaphylactic shock and airway closure."
        )

    @staticmethod
    def evaluate_seizure(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("seizure_or_convulsion", False) or screening.get("seizureOrConvulsion", False))
        
        keywords = [
            "active seizure", "convulsion", "repeated seizures", "fits now",
            "status epilepticus", "tonic clonic", "shaking uncontrollably",
            "வலிப்பு", "ஜன்னி"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_SEIZURE_001",
            rule_name="Acute Seizure / Status Epilepticus Risk",
            description="Active seizure, repeated seizures, or prolonged post-ictal state.",
            triggered=is_triggered,
            clinical_risk="High risk of status epilepticus and cerebral hypoxia."
        )

    @staticmethod
    def evaluate_poisoning(input_data: Dict[str, Any]) -> RedFlagRuleResult:
        text = str(input_data.get("chief_complaint_text", "")).lower() + " " + str(input_data.get("original_voice_transcript", "")).lower()
        screening = input_data.get("red_flags_screening", {})
        flagged = bool(screening.get("suspected_poisoning_or_overdose", False) or screening.get("suspectedPoisoningOrOverdose", False))
        
        keywords = [
            "poisoning", "poisoned", "overdose", "medication overdose",
            "pills overdose", "toxic exposure", "chemical ingestion",
            "விஷம்", "அளவுக்கு அதிகமான மருந்து"
        ]
        keyword_hit = any(kw in text for kw in keywords)
        is_triggered = flagged or keyword_hit
        
        return RedFlagRuleResult(
            rule_id="RF_TOX_001",
            rule_name="Suspected Poisoning / Acute Overdose Risk",
            description="Suspected poisoning, acute pharmaceutical overdose, or hazardous exposure.",
            triggered=is_triggered,
            clinical_risk="Acute systemic toxicity and respiratory/cardiovascular collapse."
        )

    @classmethod
    def evaluate(cls, input_data: Dict[str, Any]) -> Layer1RuleOutput:
        results = [
            cls.evaluate_cardiovascular(input_data),
            cls.evaluate_neurological(input_data),
            cls.evaluate_respiratory(input_data),
            cls.evaluate_hemorrhage(input_data),
            cls.evaluate_allergy(input_data),
            cls.evaluate_seizure(input_data),
            cls.evaluate_poisoning(input_data),
        ]
        
        triggered = [r for r in results if r.triggered]
        
        if triggered:
            rules_str = ", ".join([f"[{r.rule_id}] {r.rule_name}" for r in triggered])
            return Layer1RuleOutput(
                red_flag_detected=True,
                triggered_rules=triggered,
                forced_priority="EMERGENCY",
                ai_downgrade_allowed=False,
                layer_rationale=f"Hardcoded Red-Flag Rule Triggered: {rules_str}. Immediate clinical emergency."
            )
            
        return Layer1RuleOutput(
            red_flag_detected=False,
            triggered_rules=[],
            forced_priority=None,
            ai_downgrade_allowed=True,
            layer_rationale="Layer 1: No hardcoded red-flag rules triggered. Proceeding to Layer 2 LLM Classifier."
        )
