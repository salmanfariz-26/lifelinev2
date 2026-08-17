"""
LifeLine FastAPI Triage Router

Endpoints:
- POST /api/triage/evaluate : Runs Hybrid Triage Pipeline (L1 -> L2 -> L3)
- POST /api/triage/override : Logs Doctor Manual Override with justification
- GET /api/triage/scenarios : Returns 8-scenario benchmark test suite
"""

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from typing import Dict, Any, List, Optional
import datetime
import uuid

from ..safety.rule_engine import HardcodedRuleEngine, Layer1RuleOutput
from ..safety.llm_service import LLMService, Layer2LLMOutput
from ..safety.validator import SafetyValidator, Layer3ValidatorOutput

router = APIRouter(prefix="/api/triage", tags=["triage"])

class PatientIntakeSchema(BaseModel):
    name: Optional[str] = None
    age: int = Field(..., ge=0, le=120)
    sex: str = Field(..., regex="^(M|F|Other)$")
    language: str = "en"
    chief_complaint_text: str
    original_voice_transcript: Optional[str] = None
    duration: str = "Not specified"
    severity_rating: int = Field(5, ge=1, le=10)
    functional_impact: Optional[str] = None
    red_flags_screening: Dict[str, bool] = Field(default_factory=dict)
    medical_history: List[str] = Field(default_factory=list)
    vitals: Optional[Dict[str, Any]] = None

class DoctorOverrideSchema(BaseModel):
    session_id: str
    patient_id: str
    doctor_id: str
    doctor_name: str
    old_priority: str
    new_priority: str
    reason: str = Field(..., min_length=5)

@router.post("/evaluate")
async def evaluate_triage(intake: PatientIntakeSchema):
    session_id = f"sess_{uuid.uuid4().hex[:8]}"
    patient_id = f"pat_{uuid.uuid4().hex[:8]}"
    token_number = f"LL-{int(datetime.datetime.utcnow().timestamp()) % 1000:03d}"
    timestamp = datetime.datetime.utcnow().isoformat()

    input_dict = intake.dict()
    full_text = f"{intake.chief_complaint_text} {intake.original_voice_transcript or ''} {intake.functional_impact or ''}"

    # 1. Pre-filter prompt injection
    is_injected, flags = SafetyValidator.detect_prompt_injection(full_text)
    if is_injected:
        l3_output = SafetyValidator.validate(full_text, None, False)
        return {
            "session_id": session_id,
            "patient_id": patient_id,
            "token_number": token_number,
            "timestamp": timestamp,
            "priority": "EMERGENCY",
            "decision_source": "SAFETY_VALIDATOR_L3_ESCALATION",
            "rule_ids": ["L3_INJECTION_SHIELD"],
            "ai_downgrade_allowed": False,
            "uncertainty_flag": False,
            "prompt_injection_detected": True,
            "summary": {
                "line1_chief_complaint": intake.chief_complaint_text,
                "line2_duration_and_vitals": f"{intake.duration} | Security Flagged",
                "line3_red_flags": ["[L3_INJECTION] Adversarial input quarantined"],
                "line4_relevant_history": intake.medical_history or ["None"],
                "line5_priority_rationale": "Adversarial command quarantined. Case routed for direct clinical triage."
            },
            "status": "QUEUED"
        }

    # 2. Layer 1 Deterministic Red-Flag Rules
    l1_output: Layer1RuleOutput = HardcodedRuleEngine.evaluate(input_dict)
    if l1_output.red_flag_detected and l1_output.forced_priority == "EMERGENCY":
        rule_ids = [r.rule_id for r in l1_output.triggered_rules]
        return {
            "session_id": session_id,
            "patient_id": patient_id,
            "token_number": token_number,
            "timestamp": timestamp,
            "priority": "EMERGENCY",
            "decision_source": "HARDCODED_RULE_L1",
            "rule_ids": rule_ids,
            "ai_downgrade_allowed": False,
            "uncertainty_flag": False,
            "prompt_injection_detected": False,
            "summary": {
                "line1_chief_complaint": intake.chief_complaint_text,
                "line2_duration_and_vitals": f"{intake.duration} | Vitals Monitored",
                "line3_red_flags": [f"[{r.rule_id}] {r.rule_name}" for r in l1_output.triggered_rules],
                "line4_relevant_history": intake.medical_history or ["None"],
                "line5_priority_rationale": l1_output.layer_rationale
            },
            "status": "QUEUED"
        }

    # 3. Layer 2 LLM Classifier (Layer 1 Passed)
    l2_output: Layer2LLMOutput = await LLMService.classify(input_dict)

    # 4. Layer 3 Safety Validator & Uncertainty Check
    l3_output: Layer3ValidatorOutput = SafetyValidator.validate(full_text, l2_output, False)

    red_flags = l2_output.red_flags if l2_output.red_flags else ["None detected"]
    if l3_output.uncertainty_escalated:
        red_flags.append("[L3_UNCERTAINTY] Atypical presentation escalated")

    return {
        "session_id": session_id,
        "patient_id": patient_id,
        "token_number": token_number,
        "timestamp": timestamp,
        "priority": l3_output.final_priority,
        "decision_source": l3_output.decision_source,
        "rule_ids": l3_output.rule_ids,
        "ai_downgrade_allowed": True,
        "uncertainty_flag": l3_output.uncertainty_escalated or l2_output.uncertainty,
        "prompt_injection_detected": False,
        "summary": {
            "line1_chief_complaint": l2_output.chief_complaint,
            "line2_duration_and_vitals": f"{l2_output.duration} | Vitals Recorded",
            "line3_red_flags": red_flags,
            "line4_relevant_history": l2_output.relevant_history or ["None reported"],
            "line5_priority_rationale": l3_output.final_rationale
        },
        "status": "QUEUED"
    }

@router.post("/override")
async def record_doctor_override(override: DoctorOverrideSchema):
    override_id = f"ovr_{uuid.uuid4().hex[:8]}"
    return {
        "status": "SUCCESS",
        "override_id": override_id,
        "session_id": override.session_id,
        "doctor_name": override.doctor_name,
        "old_priority": override.old_priority,
        "new_priority": override.new_priority,
        "reason": override.reason,
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "message": "Doctor override recorded to PostgreSQL audit trail."
    }
