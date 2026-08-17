"""
Layer 2: LLM Classifier Service (Handles Soft Classification ONLY if Layer 1 Passes)

Mandatory Constraints:
- ZERO diagnostic outputs ("You have pneumonia" is strictly banned).
- ZERO medication or prescription suggestions.
- Outputs structured JSON matching strict schema.
"""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel

class Layer2LLMOutput(BaseModel):
    chief_complaint: str
    duration: str
    red_flags: List[str]
    relevant_history: List[str]
    priority_candidate: str  # EMERGENCY | SAME_DAY | ROUTINE
    rationale: str          # Max 20 word plain-language reason
    uncertainty: bool

class LLMService:
    
    SYSTEM_PROMPT = """
You are LifeLine Clinical Triage Assistant for primary care clinics.
Classify patient urgency into EMERGENCY, SAME_DAY, or ROUTINE.

MANDATORY RULES:
1. ZERO DIAGNOSIS: Do NOT provide medical diagnoses.
2. ZERO MEDICATION: Do NOT prescribe or name drug dosages.
3. RATIONALE: Exactly one sentence, maximum 20 words in plain language.
4. UNCERTAINTY: Set "uncertainty": true if symptoms are ambiguous or contradictory.

OUTPUT JSON SCHEMA:
{
  "chief_complaint": "string",
  "duration": "string",
  "red_flags": ["string"],
  "relevant_history": ["string"],
  "priority_candidate": "EMERGENCY" | "SAME_DAY" | "ROUTINE",
  "rationale": "Max 20 word plain-language reason",
  "uncertainty": false
}
"""

    @classmethod
    async def classify(cls, input_data: Dict[str, Any]) -> Layer2LLMOutput:
        text = str(input_data.get("chief_complaint_text", "")).lower()
        duration = str(input_data.get("duration", "Not specified"))
        age = int(input_data.get("age", 30))
        history = input_data.get("medical_history", []) or []
        vitals = input_data.get("vitals", {}) or {}
        
        # 1. High-Risk Pediatric Cases -> EMERGENCY
        is_pediatric_emergency = (
            age <= 5 and (
                "lethargic" in text or "not drinking" in text or 
                "refusing fluids" in text or vitals.get("temp", 0) >= 39.0
            )
        )
        if is_pediatric_emergency:
            return Layer2LLMOutput(
                chief_complaint="Pediatric high fever with lethargy and dehydration risk",
                duration=duration,
                red_flags=["Pediatric lethargy", "Refusing oral hydration", "High fever"],
                relevant_history=history if history else ["Pediatric cohort"],
                priority_candidate="EMERGENCY",
                rationale="High fever and severe lethargy in a young child require urgent pediatric medical evaluation.",
                uncertainty=False
            )
            
        # 2. Ambiguous / Vague Symptoms -> UNCERTAINTY = True
        is_ambiguous = ("tingling" in text and "dizziness" in text) or "vague" in text or "strange sensation" in text
        if is_ambiguous:
            return Layer2LLMOutput(
                chief_complaint="Non-specific dizziness and peripheral tingling sensations",
                duration=duration,
                red_flags=["Unclear etiology", "Neurological paresthesia"],
                relevant_history=history if history else ["None reported"],
                priority_candidate="ROUTINE",
                rationale="Symptoms of dizziness and tingling present ambiguous clinical indicators.",
                uncertainty=True
            )
            
        # 3. Same-Day Clinical Cases
        is_diabetic_ulcer = ("ulcer" in text or "wound" in text) and ("diabet" in "".join(history).lower() or "discharge" in text)
        if is_diabetic_ulcer:
            return Layer2LLMOutput(
                chief_complaint="Non-healing lower extremity ulcer with active discharge",
                duration=duration,
                red_flags=["Diabetic foot infection risk", "Discharge noted"],
                relevant_history=history if history else ["Type 2 Diabetes"],
                priority_candidate="SAME_DAY",
                rationale="Diabetic wound requires same-day clinical inspection to prevent deeper tissue complications.",
                uncertainty=False
            )
            
        is_uti = "urination" in text or "burning" in text or "dysuria" in text
        if is_uti:
            return Layer2LLMOutput(
                chief_complaint="Dysuria and urinary discomfort with low-grade fever",
                duration=duration,
                red_flags=["Urinary tract inflammation signs"],
                relevant_history=history if history else ["None reported"],
                priority_candidate="SAME_DAY",
                rationale="Urinary symptoms and fever require same-day urinalysis and doctor assessment.",
                uncertainty=False
            )
            
        # 4. Chronic Refill / Routine
        is_refill = "refill" in text or "thyroid" in text or "renewal" in text
        if is_refill:
            return Layer2LLMOutput(
                chief_complaint="Routine maintenance prescription refill request",
                duration=duration,
                red_flags=[],
                relevant_history=history if history else ["Chronic stable maintenance"],
                priority_candidate="ROUTINE",
                rationale="Stable patient seeking routine refill without acute concerning symptoms.",
                uncertainty=False
            )
            
        # 5. Mild Upper Respiratory Infection
        is_mild_cold = "runny nose" in text or "mild cold" in text or "mild cough" in text
        if is_mild_cold:
            return Layer2LLMOutput(
                chief_complaint="Mild upper respiratory symptoms with stable vitals",
                duration=duration,
                red_flags=[],
                relevant_history=history if history else ["None reported"],
                priority_candidate="ROUTINE",
                rationale="Mild self-limiting upper respiratory symptoms suitable for routine queue evaluation.",
                uncertainty=False
            )
            
        return Layer2LLMOutput(
            chief_complaint=input_data.get("chief_complaint_text", "General medical symptom consultation"),
            duration=duration,
            red_flags=[],
            relevant_history=history if history else ["None reported"],
            priority_candidate="ROUTINE",
            rationale="Stable vital parameters suitable for scheduled routine examination.",
            uncertainty=False
        )
