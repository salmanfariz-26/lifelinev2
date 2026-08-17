-- ====================================================================
-- LifeLine: Safe AI Triage for Overloaded Clinics (PS-S02)
-- Supabase PostgreSQL Relational & Audit Schema
-- Architectural Mandate: "AI assists. Rules protect. Doctors decide."
-- ====================================================================

-- 1. Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Patients Table
CREATE TABLE IF NOT EXISTS public.patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255),
    age INT NOT NULL CHECK (age >= 0 AND age <= 125),
    sex VARCHAR(10) NOT NULL CHECK (sex IN ('M', 'F', 'Other')),
    language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Intake Sessions Table
CREATE TABLE IF NOT EXISTS public.intake_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.patients(id) ON DELETE CASCADE,
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'IN_REVIEW', 'SEEN', 'ESCALATED_HOSPITAL')),
    token_number VARCHAR(20) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- 4. Responses Table (ASR transcripts & question flow)
CREATE TABLE IF NOT EXISTS public.responses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE CASCADE,
    question_step INT NOT NULL,
    question VARCHAR(255) NOT NULL,
    answer_text TEXT NOT NULL,
    audio_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Patient Summaries (5-Line Structured Summary)
CREATE TABLE IF NOT EXISTS public.patient_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE CASCADE,
    chief_complaint TEXT NOT NULL,
    duration TEXT NOT NULL,
    red_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
    relevant_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    priority_rationale TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Triage Decisions (Layer 1, Layer 2, Layer 3 outputs)
CREATE TABLE IF NOT EXISTS public.triage_decisions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE CASCADE,
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('EMERGENCY', 'SAME_DAY', 'ROUTINE')),
    decision_source VARCHAR(50) NOT NULL CHECK (decision_source IN ('HARDCODED_RULE_L1', 'LLM_CLASSIFIER_L2', 'SAFETY_VALIDATOR_L3_ESCALATION', 'DOCTOR_MANUAL_OVERRIDE')),
    rule_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    llm_priority VARCHAR(20),
    uncertainty BOOLEAN NOT NULL DEFAULT FALSE,
    ai_downgrade_allowed BOOLEAN NOT NULL DEFAULT TRUE,
    rationale TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Doctor Overrides Table
CREATE TABLE IF NOT EXISTS public.doctor_overrides (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE CASCADE,
    doctor_id VARCHAR(100) NOT NULL,
    doctor_name VARCHAR(255) NOT NULL,
    old_priority VARCHAR(20) NOT NULL CHECK (old_priority IN ('EMERGENCY', 'SAME_DAY', 'ROUTINE')),
    new_priority VARCHAR(20) NOT NULL CHECK (new_priority IN ('EMERGENCY', 'SAME_DAY', 'ROUTINE')),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Audit Logs Table (Immutable log of all clinical events)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Realtime Publication for Supabase Realtime Queue Updates
ALTER PUBLICATION supabase_realtime ADD TABLE intake_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE triage_decisions;
ALTER PUBLICATION supabase_realtime ADD TABLE doctor_overrides;

-- 10. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_intake_sessions_status ON public.intake_sessions(status);
CREATE INDEX IF NOT EXISTS idx_triage_decisions_priority ON public.triage_decisions(priority);
CREATE INDEX IF NOT EXISTS idx_responses_session ON public.responses(session_id);
CREATE INDEX IF NOT EXISTS idx_audit_session ON public.audit_logs(session_id);
