/**
 * LifeLine — Staff Account Provisioning Script
 * 
 * Provisions the 3 exact staff accounts in Supabase Auth & Database:
 * 1. doctor.cardiology@lifeline.demo (Dr. Arun Kumar, Cardiology)
 * 2. doctor.neurology@lifeline.demo  (Dr. Meera Nair, Neurology)
 * 3. frontdesk@lifeline.demo         (LifeLine Front Desk)
 * 
 * Password for all 3: LifeLine@Demo2026!
 * 
 * Usage:
 *   node scripts/seed_demo_accounts.js
 */

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const DEMO_ACCOUNTS = [
  {
    email: 'doctor.cardiology@lifeline.demo',
    password: 'LifeLine@Demo2026!',
    name: 'Dr. Arun Kumar',
    role: 'doctor',
    specialtyCode: 'CARDIOLOGY',
    license: 'MED-CARD-40291'
  },
  {
    email: 'doctor.neurology@lifeline.demo',
    password: 'LifeLine@Demo2026!',
    name: 'Dr. Meera Nair',
    role: 'doctor',
    specialtyCode: 'NEUROLOGY',
    license: 'MED-NEUR-78103'
  },
  {
    email: 'frontdesk@lifeline.demo',
    password: 'LifeLine@Demo2026!',
    name: 'LifeLine Front Desk',
    role: 'front_desk'
  }
];

async function seedAccounts() {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.log('\n[NOTE] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set in environment.');
    console.log('You can provision these 3 accounts directly by executing backend/schema_v2.sql in your Supabase SQL Editor.\n');
    return;
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  console.log(`Connecting to Supabase at ${SUPABASE_URL}...`);

  for (const account of DEMO_ACCOUNTS) {
    console.log(`\nProvisioning ${account.email} (${account.name})...`);

    // 1. Create or retrieve auth user
    let userId;
    const { data: userData, error: createError } = await supabase.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { name: account.name }
    });

    if (createError) {
      if (createError.message.includes('already registered')) {
        console.log(`  Auth user ${account.email} already exists. Updating password...`);
        // Find user by email
        const { data: listData } = await supabase.auth.admin.listUsers();
        const existing = listData?.users?.find(u => u.email === account.email);
        if (existing) {
          userId = existing.id;
          await supabase.auth.admin.updateUserById(userId, {
            password: account.password,
            email_confirm: true
          });
        }
      } else {
        console.error(`  Error creating auth user: ${createError.message}`);
        continue;
      }
    } else {
      userId = userData.user.id;
      console.log(`  Auth user created with ID: ${userId}`);
    }

    if (!userId) continue;

    // 2. Insert/Update Profile
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        name: account.name,
        role: account.role,
        status: 'active',
        updated_at: new Date().toISOString()
      });

    if (profileError) {
      console.error(`  Profile error: ${profileError.message}`);
    } else {
      console.log(`  Profile record linked (Role: ${account.role})`);
    }

    // 3. Link Doctor Specialization
    if (account.role === 'doctor' && account.specialtyCode) {
      const { data: specialty } = await supabase
        .from('specialties')
        .select('id')
        .eq('code', account.specialtyCode)
        .single();

      if (specialty) {
        const { error: docError } = await supabase
          .from('doctors')
          .upsert({
            id: userId,
            specialty_id: specialty.id,
            license_number: account.license
          });

        if (docError) {
          console.error(`  Doctor specialization error: ${docError.message}`);
        } else {
          console.log(`  Doctor specialization linked (${account.specialtyCode})`);
        }
      }
    }
  }

  console.log('\n>>> All 3 demo accounts provisioned successfully! <<<\n');
}

seedAccounts().catch(console.error);
