import { NextRequest, NextResponse } from 'next/server';
import { HybridTriageEngine } from '@/lib/triageEngine';
import { PatientIntakeInput } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body: PatientIntakeInput = await req.json();

    if (!body.chiefComplaintText && !body.originalVoiceTranscript) {
      return NextResponse.json(
        { error: 'Chief complaint text or voice transcript is required.' },
        { status: 400 }
      );
    }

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
