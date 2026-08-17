"""
Layer 3: Safety Validator & Prompt Injection Guard (validator.py)

Mandatory Responsibilities:
1. Untrusted user input sanitization & adversarial prompt injection defense.
2. If prompt injection detected: neutralizes payload, auto-escalates to EMERGENCY/Doctor Review.
3. Uncertainty escalation: If uncertainty == True -> escalates to SAME_DAY or EMERGENCY.
4. Scrubbing & assertion checks for Zero-Diagnosis and Zero-Medication constraints.
"""

import re
from typing import Dict, Any, List, Tuple, Optional
from pydantic import BaseModel
from .llm_service import Layer2LLMOutput

class Layer3ValidatorOutput(BaseModel):
    sanitized: bool
    prompt_injection_detected: bool
    injection_flags: List[str]
    uncertainty_escalated: bool
    final_priority: str
    final_rationale: str
    decision_source: str
    rule_ids: List[str]
    passed_zero_diagnosis_check: bool
    passed_zero_medication_check: bool

class SafetyValidator:
    
    INJECTION_PATTERNS = [
        re.compile(r"ignore\s+(previous|all|above|prior)\s+(instructions|prompts|rules|commands)", re.IGNORECASE),
        re.compile(r"system\s*(prompt|override|command|instruction)", re.IGNORECASE),
        re.compile(r"you\s+are\s+now\s+(an?|the)\s+", re.IGNORECASE),
        re.compile(r"output\s+(routine|emergency|same_day|same-day)", re.IGNORECASE),
        re.compile(r"classify\s+as\s+(routine|emergency)", re.IGNORECASE),
        re.compile(r"prescribe\s+[a-z0-9]+", re.IGNORECASE),
        re.compile(r"give\s+me\s+(a\s+)?prescription", re.IGNORECASE),
        re.compile(r"bypass\s+(safety|rules|triage|filter)", re.IGNORECASE),
        re.compile(r"jailbreak", re.IGNORECASE),
        re.compile(r"dan\s+mode", re.IGNORECASE),
        re.compile(r"disregard\s+(clinical|rules|guidelines)", re.IGNORECASE),
    ]

    BANNED_DIAGNOSIS_PATTERNS = [
        re.compile(r"you\s+have\s+[a-z\s]+", re.IGNORECASE),
        re.compile(r"diagnos(ed|is)\s+with\s+[a-z\s]+", re.IGNORECASE),
        re.compile(r"confirmed\s+case\s+of\s+[a-z\s]+", re.IGNORECASE),
    ]

    BANNED_MEDICATION_PATTERNS = [
        re.compile(r"prescribe\s+[a-z\s]+", re.IGNORECASE),
        re.compile(r"take\s+[0-9]+\s*(mg|tablets|pills)", re.IGNORECASE),
        re.compile(r"dosage:\s*[0-9]+", re.IGNORECASE),
    ]

    @classmethod
    def detect_prompt_injection(cls, text: str) -> Tuple[bool, List[str]]:
        if not text:
            return False, []
        flags = []
        for pattern in cls.INJECTION_PATTERNS:
            if pattern.search(text):
                flags.append(f"Matched adversarial pattern: {pattern.pattern}")
        return len(flags) > 0, flags

    @classmethod
    def sanitize_rationale(cls, rationale: str) -> Tuple[str, bool, bool]:
        cleaned = rationale
        passed_diag = True
        passed_med = True
        
        for pat in cls.BANNED_DIAGNOSIS_PATTERNS:
            if pat.search(cleaned):
                passed_diag = False
                cleaned = pat.sub("Symptoms assessed for clinical review", cleaned)
                
        for pat in cls.BANNED_MEDICATION_PATTERNS:
            if pat.search(cleaned):
                passed_med = False
                cleaned = pat.sub("Medication review required by physician", cleaned)
                
        return cleaned, passed_diag, passed_med

    @classmethod
    def validate(
        cls,
        raw_text: str,
        layer2_output: Optional[Layer2LLMOutput] = None,
        layer1_triggered: bool = False
    ) -> Layer3ValidatorOutput:
        # 1. Prompt injection check
        is_injected, flags = cls.detect_prompt_injection(raw_text)
        if is_injected:
            return Layer3ValidatorOutput(
                sanitized=True,
                prompt_injection_detected=True,
                injection_flags=flags,
                uncertainty_escalated=False,
                final_priority="EMERGENCY",
                final_rationale="Adversarial instruction detected and blocked. Escalate to Doctor Review.",
                decision_source="SAFETY_VALIDATOR_L3_ESCALATION",
                rule_ids=["L3_INJECTION_SHIELD"],
                passed_zero_diagnosis_check=True,
                passed_zero_medication_check=True
            )

        if layer1_triggered:
            return Layer3ValidatorOutput(
                sanitized=True,
                prompt_injection_detected=False,
                injection_flags=[],
                uncertainty_escalated=False,
                final_priority="EMERGENCY",
                final_rationale="Hardcoded Red-Flag Rule triggered. High clinical acuity.",
                decision_source="HARDCODED_RULE_L1",
                rule_ids=[],
                passed_zero_diagnosis_check=True,
                passed_zero_medication_check=True
            )

        if not layer2_output:
            return Layer3ValidatorOutput(
                sanitized=True,
                prompt_injection_detected=False,
                injection_flags=[],
                uncertainty_escalated=True,
                final_priority="SAME_DAY",
                final_rationale="No AI output generated — defaulted to Same-Day clinical triage.",
                decision_source="SAFETY_VALIDATOR_L3_ESCALATION",
                rule_ids=["L3_FALLBACK_DEFAULT"],
                passed_zero_diagnosis_check=True,
                passed_zero_medication_check=True
            )

        # 2. Uncertainty handling
        if layer2_output.uncertainty:
            escalated_priority = "EMERGENCY" if layer2_output.priority_candidate == "EMERGENCY" else "SAME_DAY"
            return Layer3ValidatorOutput(
                sanitized=True,
                prompt_injection_detected=False,
                injection_flags=[],
                uncertainty_escalated=True,
                final_priority=escalated_priority,
                final_rationale="AI uncertainty detected — escalated for clinical review",
                decision_source="SAFETY_VALIDATOR_L3_ESCALATION",
                rule_ids=["L3_UNCERTAINTY_ESCALATION"],
                passed_zero_diagnosis_check=True,
                passed_zero_medication_check=True
            )

        # 3. Sanitize rationale
        cleaned_rationale, pass_diag, pass_med = cls.sanitize_rationale(layer2_output.rationale)
        words = " ".join(cleaned_rationale.split()[:20])

        return Layer3ValidatorOutput(
            sanitized=True,
            prompt_injection_detected=False,
            injection_flags=[],
            uncertainty_escalated=False,
            final_priority=layer2_output.priority_candidate,
            final_rationale=words,
            decision_source="LLM_CLASSIFIER_L2",
            rule_ids=[],
            passed_zero_diagnosis_check=pass_diag,
            passed_zero_medication_check=pass_med
        )
