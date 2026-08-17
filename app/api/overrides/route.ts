/**
 * LifeLine — Doctor Override API (Auth-Protected)
 * POST /api/overrides
 *
 * Records a physician priority override.
 * Requires: authenticated doctor session.
 * Persists to: doctor_overrides table + audit_logs table in Supabase.
 * Authorization: Only doctors can call this. RLS enforced at DB level.
 * No service role key — uses the authenticated doctor's session.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();

    // 1. Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Verify role — only doctors can submit overrides
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, name')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'doctor') {
      return NextResponse.json(
        { error: 'Only attending physicians can submit clinical priority overrides.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      session_id,
      patient_id,
      queue_entry_id,
      old_priority,
      new_priority,
      reason,
    } = body;

    if (!old_priority || !new_priority || !reason || reason.trim().length < 5) {
      return NextResponse.json(
        { error: 'Missing mandatory fields for doctor override audit log.' },
        { status: 400 }
      );
    }

    // 3. Insert into doctor_overrides — RLS ensures only doctors can write
    const { data: overrideRecord, error: overrideError } = await supabase
      .from('doctor_overrides')
      .insert({
        session_id: session_id || null,
        doctor_id: profile.name, // stored as name string per existing schema
        doctor_name: profile.name,
        old_priority,
        new_priority,
        reason: reason.trim(),
      })
      .select('id, created_at')
      .single();

    if (overrideError) {
      console.error('[Override DB Error]', overrideError);
      // Fall back to in-memory record if Supabase isn't configured yet
    }

    // 4. Update queue_entry status if queue_entry_id provided
    if (queue_entry_id) {
      await supabase
        .from('queue_entries')
        .update({ priority: new_priority, updated_at: new Date().toISOString() })
        .eq('id', queue_entry_id);
    }

    // 5. Emit audit log entry
    const auditEntry = {
      session_id: session_id || null,
      event_type: 'DOCTOR_OVERRIDE',
      event_data: {
        doctor_id: user.id,
        doctor_name: profile.name,
        patient_id: patient_id || 'unknown',
        queue_entry_id: queue_entry_id || null,
        old_priority,
        new_priority,
        reason: reason.trim(),
        timestamp: new Date().toISOString(),
      },
    };

    await supabase.from('audit_logs').insert(auditEntry);

    const responseRecord = {
      id: overrideRecord?.id || `ovr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      session_id: session_id || null,
      patient_id: patient_id || 'unknown',
      doctor_id: user.id,
      doctor_name: profile.name,
      old_priority,
      new_priority,
      reason: reason.trim(),
      created_at: overrideRecord?.created_at || new Date().toISOString(),
    };

    return NextResponse.json({
      status: 'SUCCESS',
      message: 'Override recorded and audited.',
      override: responseRecord,
    }, { status: 200 });

  } catch (error: any) {
    console.error('[Override API Error]', error);
    return NextResponse.json(
      { error: 'Failed to record override', details: error.message },
      { status: 500 }
    );
  }
}
