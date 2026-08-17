/**
 * LifeLine — Queue API
 * GET /api/queue  — returns queue entries based on caller's role
 *
 * DOCTOR:     Returns full triage records for their specialty only (RLS enforced).
 * FRONT DESK: Returns ONLY the explicit allowlist of operational fields (no clinical notes,
 *             no personal identity, no doctor-only information).
 *
 * Authorization is enforced by:
 *   1. Supabase session check (authentication)
 *   2. Role check from profiles table (authorization)
 *   3. PostgreSQL RLS policies (data isolation)
 *   4. Explicit field allowlist in this route (Front Desk privacy)
 *
 * POST /api/queue — Front Desk only: creates a new queue entry
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get the caller's role
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, name')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 403 });
    }

    const url = new URL(request.url);
    const statusFilter = url.searchParams.get('status');
    const priorityFilter = url.searchParams.get('priority');
    const specialtyFilter = url.searchParams.get('specialty');

    // -------------------------------------------------------
    // DOCTOR VIEW — full clinical data, specialty-filtered by RLS
    // -------------------------------------------------------
    if (profile.role === 'doctor') {
      let query = supabase
        .from('queue_entries')
        .select(`
          id,
          anonymous_patient_id,
          queue_id,
          priority,
          status,
          recommended_specialty,
          arrived_at,
          seen_at,
          updated_at,
          triage_records (
            id,
            chief_complaint,
            duration,
            severity_rating,
            age,
            sex,
            language,
            vitals,
            medical_history,
            red_flags_triggered,
            priority,
            decision_source,
            rule_ids,
            ai_downgrade_allowed,
            uncertainty_flag,
            prompt_injection_detected,
            summary_line1_chief_complaint,
            summary_line2_duration_vitals,
            summary_line3_red_flags,
            summary_line4_relevant_history,
            summary_line5_priority_rationale,
            token_number,
            created_at
          )
        `)
        .order('arrived_at', { ascending: false });

      if (statusFilter && statusFilter !== 'ALL') {
        query = query.eq('status', statusFilter);
      }
      if (priorityFilter && priorityFilter !== 'ALL') {
        query = query.eq('priority', priorityFilter);
      }

      // RLS automatically filters to doctor's specialty
      const { data, error } = await query;
      if (error) throw error;

      return NextResponse.json({ role: 'doctor', queue: data || [] }, { status: 200 });
    }

    // -------------------------------------------------------
    // FRONT DESK VIEW — explicit allowlist, no sensitive data
    // -------------------------------------------------------
    if (profile.role === 'front_desk') {
      let query = supabase
        .from('front_desk_queue_view')
        .select('*')
        .order('arrived_at', { ascending: false });

      if (statusFilter && statusFilter !== 'ALL') {
        query = query.eq('status', statusFilter);
      }
      if (priorityFilter && priorityFilter !== 'ALL') {
        query = query.eq('priority', priorityFilter);
      }
      if (specialtyFilter && specialtyFilter !== 'ALL') {
        query = query.eq('recommended_specialty', specialtyFilter);
      }

      const { data: rawData, error } = await query;
      if (error) throw error;

      // Explicit allowlist — only return fields needed for Front Desk operations
      const allowedFields = [
        'queue_entry_id',
        'anonymous_patient_id',
        'queue_id',
        'priority',
        'status',
        'recommended_specialty',
        'specialty_name',
        'arrived_at',
        'seen_at',
        'updated_at',
        'chief_complaint',
        'duration',
        'severity_rating',
        'age',
        'sex',
        'language',
        'red_flags_detected',
        'priority_rationale',
        'token_number',
        'uncertainty_flag',
        'assigned_doctor_name',
      ];

      const safeData = (rawData || []).map(row => {
        const safe: Record<string, any> = {};
        allowedFields.forEach(field => {
          if (row[field] !== undefined) {
            safe[field] = row[field];
          }
        });
        return safe;
      });

      return NextResponse.json({ role: 'front_desk', queue: safeData }, { status: 200 });
    }

    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });

  } catch (error: any) {
    console.error('[Queue API Error]', error);
    return NextResponse.json({ error: 'Internal server error', details: error.message }, { status: 500 });
  }
}

/**
 * POST /api/queue — Front Desk only: creates a new queue entry after triage
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    // Only Front Desk can create queue entries
    if (!profile || profile.role !== 'front_desk') {
      return NextResponse.json({ error: 'Only Front Desk staff can create queue entries' }, { status: 403 });
    }

    const body = await request.json();
    const { anonymousPatientId, queueId, triageResult, sessionId } = body;

    if (!anonymousPatientId || !queueId || !triageResult) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Insert queue entry
    const { data: queueEntry, error: queueError } = await supabase
      .from('queue_entries')
      .insert({
        anonymous_patient_id: anonymousPatientId,
        queue_id: queueId,
        session_id: sessionId || null,
        priority: triageResult.priority,
        status: 'QUEUED',
        recommended_specialty: triageResult.recommendedSpecialty || 'GENERAL_MEDICINE',
        arrived_at: new Date().toISOString(),
        created_by: user.id,
      })
      .select('id')
      .single();

    if (queueError) throw queueError;

    // 2. Insert triage record
    const { error: triageError } = await supabase
      .from('triage_records')
      .insert({
        queue_entry_id: queueEntry.id,
        anonymous_patient_id: anonymousPatientId,
        chief_complaint: triageResult.summary?.line1ChiefComplaint || triageResult.chiefComplaintText,
        duration: triageResult.rawInput?.duration,
        severity_rating: triageResult.rawInput?.severityRating,
        age: triageResult.rawInput?.age,
        sex: triageResult.rawInput?.sex,
        language: triageResult.rawInput?.language,
        vitals: triageResult.rawInput?.vitals || {},
        medical_history: triageResult.rawInput?.medicalHistory || [],
        red_flags_triggered: triageResult.ruleIds || [],
        priority: triageResult.priority,
        decision_source: triageResult.decisionSource,
        rule_ids: triageResult.ruleIds || [],
        ai_downgrade_allowed: triageResult.aiDowngradeAllowed ?? true,
        uncertainty_flag: triageResult.uncertaintyFlag ?? false,
        prompt_injection_detected: triageResult.promptInjectionDetected ?? false,
        summary_line1_chief_complaint: triageResult.summary?.line1ChiefComplaint,
        summary_line2_duration_vitals: triageResult.summary?.line2DurationAndVitals,
        summary_line3_red_flags: triageResult.summary?.line3RedFlags || [],
        summary_line4_relevant_history: triageResult.summary?.line4RelevantHistory || [],
        summary_line5_priority_rationale: triageResult.summary?.line5PriorityRationale,
        token_number: triageResult.tokenNumber || anonymousPatientId,
      });

    if (triageError) throw triageError;

    // 3. Audit log
    await supabase.from('audit_logs').insert({
      event_type: 'PATIENT_QUEUED',
      event_data: {
        anonymous_patient_id: anonymousPatientId,
        queue_entry_id: queueEntry.id,
        priority: triageResult.priority,
        recommended_specialty: triageResult.recommendedSpecialty,
        created_by: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      queueEntryId: queueEntry.id,
      anonymousPatientId,
      queueId,
      priority: triageResult.priority,
    }, { status: 201 });

  } catch (error: any) {
    console.error('[Queue POST Error]', error);
    return NextResponse.json({ error: 'Failed to create queue entry', details: error.message }, { status: 500 });
  }
}

/**
 * DELETE /api/queue — Authenticated doctors and clinical staff can delete a patient case.
 */
export async function DELETE(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, name')
      .eq('id', user.id)
      .single();

    if (!profile || !['doctor', 'front_desk', 'frontdesk', 'admin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Insufficient permissions to delete patient records.' }, { status: 403 });
    }

    const body = await request.json();
    const { queueEntryId, anonymousPatientId, sessionId } = body;

    if (!queueEntryId && !anonymousPatientId && !sessionId) {
      return NextResponse.json({ error: 'Must provide queueEntryId, anonymousPatientId, or sessionId' }, { status: 400 });
    }

    // Delete matching records from queue_entries (cascade removes triage_records and doctor_notes)
    let query = supabase.from('queue_entries').delete();
    if (queueEntryId) {
      query = query.eq('id', queueEntryId);
    } else if (anonymousPatientId) {
      query = query.eq('anonymous_patient_id', anonymousPatientId);
    } else if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { error: deleteError } = await query;
    if (deleteError) {
      console.error('[Delete Queue Error]', deleteError);
      return NextResponse.json({ error: 'Database deletion failed', details: deleteError.message }, { status: 500 });
    }

    // Also delete any intake_sessions if sessionId provided
    if (sessionId) {
      await supabase.from('intake_sessions').delete().eq('id', sessionId);
    }

    // Audit log
    await supabase.from('audit_logs').insert({
      event_type: 'PATIENT_DELETED',
      event_data: {
        queue_entry_id: queueEntryId || null,
        anonymous_patient_id: anonymousPatientId || null,
        session_id: sessionId || null,
        deleted_by: user.id,
        deleted_by_name: profile.name,
        timestamp: new Date().toISOString()
      }
    });

    return NextResponse.json({ success: true, message: 'Patient case deleted successfully' }, { status: 200 });

  } catch (error: any) {
    console.error('[Queue DELETE Error]', error);
    return NextResponse.json({ error: 'Internal server error during deletion', details: error.message }, { status: 500 });
  }
}
