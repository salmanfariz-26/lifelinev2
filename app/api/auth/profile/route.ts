/**
 * LifeLine — Auth Profile API
 * GET /api/auth/profile
 *
 * Returns the authenticated user's profile (role, name, specialization).
 * Used by client components to know which role they are.
 * Reads from the user's own session — no service role key needed.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, name, role, status, specialization')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    // If doctor, fetch specialization
    let specialization: string | null = profile.specialization || null;
    let specialtyCode: string | null = null;
    if (profile.role === 'doctor') {
      const { data: doctorData } = await supabase
        .from('doctors')
        .select('specialty_id, specialties(name, code)')
        .eq('id', user.id)
        .single();

      if (!specialization) {
        specialization = (doctorData?.specialties as any)?.name || 'General Medicine';
      }
      const safeSpec = specialization || 'General Medicine';
      specialtyCode = (doctorData?.specialties as any)?.code || safeSpec.toUpperCase().replace(/\s+/g, '_');
    }

    return NextResponse.json({
      id: profile.id,
      name: profile.name,
      role: profile.role,
      status: profile.status,
      ...(profile.role === 'doctor' && { specialization, specialtyCode }),
    }, { status: 200 });

  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error', details: error.message }, { status: 500 });
  }
}
