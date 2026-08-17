-- ====================================================================
-- LifeLine — Complete Database & Role-Based Profile Setup
-- 
-- Run this ONCE in your Supabase Dashboard -> SQL Editor
-- (Project: https://jnqomxodbswypkxkhzag.supabase.co)
--
-- This script:
--   1. Creates all clinical & triage tables (IF NOT EXISTS)
--   2. Creates public.profiles with role & specialization columns
--   3. Enables Row Level Security on all tables
--   4. Creates secure RLS policies (restricted to authenticated role)
--   5. Creates the Front Desk privacy view
--   6. Inserts/Updates profile and doctor records for the 3 existing Auth users
--   7. Configures Supabase Realtime subscriptions
-- ====================================================================

-- 0. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------
-- 1. Base Clinical Tables
-- ----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255),
    age INT NOT NULL CHECK (age >= 0 AND age <= 125),
    sex VARCHAR(10) NOT NULL CHECK (sex IN ('M', 'F', 'Other')),
    language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ta')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.intake_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES public.patients(id) ON DELETE CASCADE,
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'IN_REVIEW', 'SEEN', 'ESCALATED_HOSPITAL')),
    token_number VARCHAR(20) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.responses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE CASCADE,
    question_step INT NOT NULL,
    question VARCHAR(255) NOT NULL,
    answer_text TEXT NOT NULL,
    audio_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- 2. Medical Specialties Lookup Table
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.specialties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(30) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.specialties (name, code) VALUES
    ('Cardiology', 'CARDIOLOGY'),
    ('Pulmonology', 'PULMONOLOGY'),
    ('Neurology', 'NEUROLOGY'),
    ('General Medicine', 'GENERAL_MEDICINE'),
    ('Pediatrics', 'PEDIATRICS'),
    ('Orthopedics', 'ORTHOPEDICS'),
    ('Dermatology', 'DERMATOLOGY'),
    ('Emergency Medicine', 'EMERGENCY_MEDICINE'),
    ('Gastroenterology', 'GASTROENTEROLOGY'),
    ('Psychiatry', 'PSYCHIATRY')
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------
-- 3. Profiles Table (Linked to auth.users)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('doctor', 'frontdesk', 'front_desk', 'admin')),
    specialization VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure columns exist if table was already created
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS specialization VARCHAR(100);
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role IN ('doctor', 'frontdesk', 'front_desk', 'admin'));

-- ----------------------------------------------------------------
-- 4. Doctors Table (Extends profiles with Medical Department)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctors (
    id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    specialty_id UUID NOT NULL REFERENCES public.specialties(id),
    license_number VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- 5. Persistent Queue Entries
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.queue_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    anonymous_patient_id VARCHAR(20) NOT NULL,
    queue_id VARCHAR(20) NOT NULL,
    session_id UUID REFERENCES public.intake_sessions(id) ON DELETE SET NULL,
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('EMERGENCY', 'SAME_DAY', 'ROUTINE')),
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED' CHECK (
        status IN ('QUEUED', 'IN_TRIAGE', 'IN_REVIEW', 'SEEN', 'ESCALATED_HOSPITAL', 'COMPLETED')
    ),
    recommended_specialty VARCHAR(100),
    assigned_doctor_id UUID REFERENCES public.doctors(id) ON DELETE SET NULL,
    arrived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    seen_at TIMESTAMPTZ,
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- 6. Triage Records (Clinical Output Storage)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.triage_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    queue_entry_id UUID NOT NULL REFERENCES public.queue_entries(id) ON DELETE CASCADE,
    anonymous_patient_id VARCHAR(20) NOT NULL,
    chief_complaint TEXT,
    duration TEXT,
    severity_rating INT CHECK (severity_rating BETWEEN 1 AND 10),
    age INT,
    sex VARCHAR(10),
    language VARCHAR(10),
    vitals JSONB DEFAULT '{}'::jsonb,
    medical_history JSONB DEFAULT '[]'::jsonb,
    red_flags_triggered JSONB DEFAULT '[]'::jsonb,
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('EMERGENCY', 'SAME_DAY', 'ROUTINE')),
    decision_source VARCHAR(50) NOT NULL,
    rule_ids JSONB DEFAULT '[]'::jsonb,
    ai_downgrade_allowed BOOLEAN DEFAULT TRUE,
    uncertainty_flag BOOLEAN DEFAULT FALSE,
    prompt_injection_detected BOOLEAN DEFAULT FALSE,
    summary_line1_chief_complaint TEXT,
    summary_line2_duration_vitals TEXT,
    summary_line3_red_flags JSONB DEFAULT '[]'::jsonb,
    summary_line4_relevant_history JSONB DEFAULT '[]'::jsonb,
    summary_line5_priority_rationale TEXT,
    token_number VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- 7. Private Doctor Notes (Attending Doctor Only)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctor_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    queue_entry_id UUID NOT NULL REFERENCES public.queue_entries(id) ON DELETE CASCADE,
    anonymous_patient_id VARCHAR(20) NOT NULL,
    doctor_id UUID NOT NULL REFERENCES public.doctors(id),
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- 8. Front Desk Operational Queue View (Strict Field Allowlist)
-- ----------------------------------------------------------------
CREATE OR REPLACE VIEW public.front_desk_queue_view AS
SELECT
    qe.id                               AS queue_entry_id,
    qe.anonymous_patient_id,
    qe.queue_id,
    qe.priority,
    qe.status,
    qe.recommended_specialty,
    qe.arrived_at,
    qe.seen_at,
    qe.updated_at,
    tr.chief_complaint,
    tr.duration,
    tr.severity_rating,
    tr.age,
    tr.sex,
    tr.language,
    tr.summary_line3_red_flags          AS red_flags_detected,
    tr.summary_line5_priority_rationale AS priority_rationale,
    tr.token_number,
    tr.uncertainty_flag,
    p_doc.name                          AS assigned_doctor_name,
    s.name                              AS specialty_name
FROM public.queue_entries qe
LEFT JOIN public.triage_records tr ON tr.queue_entry_id = qe.id
LEFT JOIN public.doctors d ON d.id = qe.assigned_doctor_id
LEFT JOIN public.profiles p_doc ON p_doc.id = d.id
LEFT JOIN public.specialties s ON s.code = qe.recommended_specialty;

-- ----------------------------------------------------------------
-- 9. Row Level Security (RLS) Configuration
-- ----------------------------------------------------------------
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intake_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.triage_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.triage_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running
DROP POLICY IF EXISTS "specialties_read_authenticated" ON public.specialties;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "doctors_select_all" ON public.doctors;
DROP POLICY IF EXISTS "queue_select_all" ON public.queue_entries;
DROP POLICY IF EXISTS "queue_insert_all" ON public.queue_entries;
DROP POLICY IF EXISTS "queue_update_all" ON public.queue_entries;
DROP POLICY IF EXISTS "triage_select_all" ON public.triage_records;
DROP POLICY IF EXISTS "triage_insert_all" ON public.triage_records;
DROP POLICY IF EXISTS "doctor_notes_select" ON public.doctor_notes;
DROP POLICY IF EXISTS "doctor_notes_insert" ON public.doctor_notes;
DROP POLICY IF EXISTS "doctor_notes_update" ON public.doctor_notes;
DROP POLICY IF EXISTS "overrides_insert_all" ON public.doctor_overrides;
DROP POLICY IF EXISTS "overrides_select_doctor" ON public.doctor_overrides;
DROP POLICY IF EXISTS "audit_insert_all" ON public.audit_logs;
DROP POLICY IF EXISTS "patients_insert_authenticated" ON public.patients;
DROP POLICY IF EXISTS "patients_select_authenticated" ON public.patients;
DROP POLICY IF EXISTS "intake_sessions_insert_authenticated" ON public.intake_sessions;
DROP POLICY IF EXISTS "intake_sessions_select_authenticated" ON public.intake_sessions;
DROP POLICY IF EXISTS "responses_insert_authenticated" ON public.responses;
DROP POLICY IF EXISTS "responses_select_authenticated" ON public.responses;
DROP POLICY IF EXISTS "patient_summaries_insert_authenticated" ON public.patient_summaries;
DROP POLICY IF EXISTS "patient_summaries_select_authenticated" ON public.patient_summaries;
DROP POLICY IF EXISTS "triage_decisions_insert_authenticated" ON public.triage_decisions;
DROP POLICY IF EXISTS "triage_decisions_select_authenticated" ON public.triage_decisions;

-- ===== Specialties: Any authenticated user can read =====
CREATE POLICY "specialties_read_authenticated" ON public.specialties
  FOR SELECT TO authenticated USING (true);

-- ===== Profiles: Only authenticated users can read profiles; users can only update their own =====
CREATE POLICY "profiles_select_authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

-- ===== Doctors: Authenticated staff can read doctor records =====
CREATE POLICY "doctors_select_all" ON public.doctors
  FOR SELECT TO authenticated USING (true);

-- ===== Queue Entries: Authenticated staff can read/insert/update/delete =====
CREATE POLICY "queue_select_all" ON public.queue_entries
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "queue_insert_all" ON public.queue_entries
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "queue_update_all" ON public.queue_entries
  FOR UPDATE TO authenticated USING (true);
CREATE POLICY "queue_delete_all" ON public.queue_entries
  FOR DELETE TO authenticated USING (true);

-- ===== Triage Records: Authenticated staff can read/insert =====
CREATE POLICY "triage_select_all" ON public.triage_records
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "triage_insert_all" ON public.triage_records
  FOR INSERT TO authenticated WITH CHECK (true);

-- ===== Doctor Notes: PRIVATE — only the attending physician =====
CREATE POLICY "doctor_notes_select" ON public.doctor_notes
  FOR SELECT TO authenticated USING (auth.uid() = doctor_id);
CREATE POLICY "doctor_notes_insert" ON public.doctor_notes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = doctor_id);
CREATE POLICY "doctor_notes_update" ON public.doctor_notes
  FOR UPDATE TO authenticated USING (auth.uid() = doctor_id);

-- ===== Doctor Overrides: Authenticated doctors can insert & read =====
CREATE POLICY "overrides_insert_all" ON public.doctor_overrides
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "overrides_select_doctor" ON public.doctor_overrides
  FOR SELECT TO authenticated USING (true);

-- ===== Audit Logs: Insert only =====
CREATE POLICY "audit_insert_all" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (true);

-- ===== Clinical Intake Tables: Authenticated staff access =====
CREATE POLICY "patients_insert_authenticated" ON public.patients
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patients_select_authenticated" ON public.patients
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "intake_sessions_insert_authenticated" ON public.intake_sessions
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "intake_sessions_select_authenticated" ON public.intake_sessions
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "responses_insert_authenticated" ON public.responses
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "responses_select_authenticated" ON public.responses
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "patient_summaries_insert_authenticated" ON public.patient_summaries
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "patient_summaries_select_authenticated" ON public.patient_summaries
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "triage_decisions_insert_authenticated" ON public.triage_decisions
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "triage_decisions_select_authenticated" ON public.triage_decisions
  FOR SELECT TO authenticated USING (true);

-- ----------------------------------------------------------------
-- 10. Realtime Subscriptions
-- ----------------------------------------------------------------
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_entries;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.doctor_overrides;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ----------------------------------------------------------------
-- 11. INSERT / UPDATE PROFILES & DOCTORS FOR THE 3 AUTH USERS
-- ----------------------------------------------------------------
DO $$
DECLARE
    v_cardio_uid UUID := '76eeaacb-40ca-4dcd-8a31-7803eaccfae2';
    v_neuro_uid  UUID := '47ecfdfd-7451-40ad-b043-b9bfce49a48b';
    v_front_uid  UUID := '1768289c-c766-4e55-a09f-77db9f650a93';
    v_cardio_spec_id UUID;
    v_neuro_spec_id  UUID;
BEGIN
    -- Fetch specialty IDs
    SELECT id INTO v_cardio_spec_id FROM public.specialties WHERE code = 'CARDIOLOGY';
    SELECT id INTO v_neuro_spec_id  FROM public.specialties WHERE code = 'NEUROLOGY';

    -- 1. Upsert Profiles with Role & Specialization
    INSERT INTO public.profiles (id, name, role, specialization, status) VALUES
        (v_cardio_uid, 'Dr. Arun Kumar',       'doctor',     'Cardiology', 'active'),
        (v_neuro_uid,  'Dr. Meera Nair',       'doctor',     'Neurology',  'active'),
        (v_front_uid,  'LifeLine Front Desk',  'front_desk', NULL,         'active')
    ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        specialization = EXCLUDED.specialization,
        status = EXCLUDED.status,
        updated_at = NOW();

    -- 2. Upsert Doctors (Departments)
    IF v_cardio_spec_id IS NOT NULL THEN
        INSERT INTO public.doctors (id, specialty_id, license_number)
        VALUES (v_cardio_uid, v_cardio_spec_id, 'MED-CARD-40291')
        ON CONFLICT (id) DO UPDATE SET specialty_id = v_cardio_spec_id;
    END IF;

    IF v_neuro_spec_id IS NOT NULL THEN
        INSERT INTO public.doctors (id, specialty_id, license_number)
        VALUES (v_neuro_uid, v_neuro_spec_id, 'MED-NEUR-78103')
        ON CONFLICT (id) DO UPDATE SET specialty_id = v_neuro_spec_id;
    END IF;

    RAISE NOTICE '✅ LifeLine profiles and doctor records created for 3 existing Auth users.';
END $$;
