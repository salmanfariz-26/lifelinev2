import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      session_id,
      patient_id,
      doctor_id,
      doctor_name,
      old_priority,
      new_priority,
      reason
    } = body;

    if (!session_id || !old_priority || !new_priority || !reason) {
      return NextResponse.json(
        { error: 'Missing mandatory fields for doctor override audit log.' },
        { status: 400 }
      );
    }

    const overrideRecord = {
      id: `ovr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      session_id,
      patient_id: patient_id || 'unknown',
      doctor_id: doctor_id || 'doc_unknown',
      doctor_name: doctor_name || 'Attending Physician',
      old_priority,
      new_priority,
      reason,
      created_at: new Date().toISOString()
    };

    const auditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      session_id,
      event_type: 'DOCTOR_OVERRIDE',
      event_data: overrideRecord,
      created_at: new Date().toISOString()
    };

    console.log('[AUDIT LOG ENFORCED]', JSON.stringify(auditLog));

    return NextResponse.json({
      status: 'SUCCESS',
      message: 'Override recorded in audit logs.',
      override: overrideRecord,
      audit: auditLog
    }, { status: 200 });

  } catch (error: any) {
    return NextResponse.json(
      { error: 'Failed to record override', details: error.message },
      { status: 500 }
    );
  }
}
