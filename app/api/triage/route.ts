/**
 * LifeLine — Triage API Route (Auth-Protected)
 * POST /api/triage — Evaluates intake through the existing hybrid triage engine.
 *                    Requires an authenticated session (front_desk role).
 *                    After evaluation, the caller is responsible for persisting
 *                    the result via POST /api/queue.
 *
 * GET /api/triage  — Health check (public, no auth required).
 *
 * IMPORTANT: The actual triage logic (HybridTriageEngine) is UNCHANGED.
 * This route only adds auth verification around the existing engine.
 */
import { NextRequest, NextResponse } from 'next/server';
import { HybridTriageEngine } from '@/lib/triageEngine';
import { PatientIntakeInput } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    // Verify authentication — only authenticated staff can trigger triage
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in to continue.' },
        { status: 401 }
      );
    }

    // Verify role — only front_desk (or doctor in some cases) can submit intake
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || !['front_desk', 'doctor'].includes(profile.role)) {
      return NextResponse.json(
        { error: 'Insufficient permissions to submit patient intake.' },
        { status: 403 }
      );
    }

    const body: PatientIntakeInput = await req.json();

    if (!body.chiefComplaintText && !body.originalVoiceTranscript) {
      return NextResponse.json(
        { error: 'Chief complaint text or voice transcript is required.' },
        { status: 400 }
      );
    }

    // Run the existing triage engine — UNCHANGED
    const triageResult = await HybridTriageEngine.evaluateIntake(body);

    return NextResponse.json(triageResult, { status: 200 });
  } catch (error: any) {
    console.error('Triage Evaluation Error:', error);
    return NextResponse.json(
      { error: 'Internal triage evaluation failed', details: error.message },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'HEALTHY',
    engine: 'LifeLine Hybrid Triage Engine',
    mandate: 'AI assists. Rules protect. Doctors decide.',
    layers: [
      'Layer 1: Deterministic Hardcoded Red-Flag Rule Engine',
      'Layer 2: Structured JSON LLM Classifier',
      'Layer 3: Safety Validator & Injection Guard'
    ]
  });
}
