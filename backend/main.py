"""
LifeLine — Safe AI Triage for Overloaded Clinics (PS-S02)
FastAPI Backend Application
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .app.api.triage_router import router as triage_router

app = FastAPI(
    title="LifeLine AI Triage API",
    description="Safety-first Hybrid Clinical Triage Engine (PS-S02)",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(triage_router)

@app.get("/")
def health_check():
    return {
        "service": "LifeLine AI Triage API",
        "status": "HEALTHY",
        "mandate": "AI assists. Rules protect. Doctors decide.",
        "layers": [
            "Layer 1: Deterministic Hardcoded Red-Flag Rule Engine (RF_CARD_001, RF_NEURO_001, RF_RESP_001, RF_HEM_001)",
            "Layer 2: Structured JSON LLM Classifier (Zero-Diagnosis, Zero-Prescription)",
            "Layer 3: Safety Validator & Injection Defense (Uncertainty Escalation)"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
