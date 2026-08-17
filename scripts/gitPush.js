const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const fs = require('fs');
const path = require('path');

const repoDir = path.resolve(__dirname, '..');
const remoteUrl = 'https://github.com/salmanfariz-26/lifelinev1.git';

async function initAndCommit() {
  console.log('1. Initializing Git repository...');
  try {
    await git.init({ fs, dir: repoDir, defaultBranch: 'main' });
  } catch (e) {
    console.log('Git already initialized or init warning:', e.message);
  }

  console.log('2. Staging all files...');
  // Read all files respecting .gitignore
  const filesToStage = [
    'README.md',
    '.gitignore',
    'package.json',
    'tsconfig.json',
    'tailwind.config.js',
    'postcss.config.js',
    'next.config.js',
    'app/layout.tsx',
    'app/globals.css',
    'app/page.tsx',
    'app/patient/page.tsx',
    'app/doctor/page.tsx',
    'app/api/triage/route.ts',
    'app/api/overrides/route.ts',
    'components/VoiceRecorder.tsx',
    'components/DoctorOverrideModal.tsx',
    'components/ScenarioBenchmarkDrawer.tsx',
    'lib/types.ts',
    'lib/ruleEngine.ts',
    'lib/llmClassifier.ts',
    'lib/safetyValidator.ts',
    'lib/triageEngine.ts',
    'lib/mockScenarios.ts',
    'lib/mockData.ts',
    'lib/audioSynthesis.ts',
    'backend/main.py',
    'backend/requirements.txt',
    'backend/schema.sql',
    'backend/app/safety/rule_engine.py',
    'backend/app/safety/llm_service.py',
    'backend/app/safety/validator.py',
    'backend/app/api/triage_router.py',
    'scripts/verifyScenarios.ts',
    'scripts/gitPush.js'
  ];

  for (const file of filesToStage) {
    if (fs.existsSync(path.join(repoDir, file))) {
      await git.add({ fs, dir: repoDir, filepath: file });
    }
  }

  console.log('3. Creating commit...');
  let sha;
  try {
    sha = await git.commit({
      fs,
      dir: repoDir,
      author: {
        name: 'LifeLine Developer',
        email: 'dev@lifeline.health',
      },
      message: 'feat: LifeLine Safe AI Triage prototype (PS-S02) with hybrid engine, patient voice intake, doctor queue & 8-scenario suite',
    });
    console.log(`Commit created: ${sha}`);
  } catch (err) {
    console.log('Commit note:', err.message);
  }

  // Check remote
  const remotes = await git.listRemotes({ fs, dir: repoDir });
  if (!remotes.some(r => r.remote === 'origin')) {
    await git.addRemote({
      fs,
      dir: repoDir,
      remote: 'origin',
      url: remoteUrl,
    });
    console.log(`Remote 'origin' set to ${remoteUrl}`);
  }

  const token = process.env.GITHUB_TOKEN || process.argv[2];

  if (!token) {
    console.log('\n================================================================');
    console.log('REPOSITORY PREPARED & COMMITTED LOCALLY!');
    console.log('To push to GitHub, run:');
    console.log('  node scripts/gitPush.js <YOUR_GITHUB_PERSONAL_ACCESS_TOKEN>');
    console.log('or with standard git:');
    console.log('  git push -u origin main');
    console.log('================================================================\n');
    return;
  }

  console.log(`4. Pushing to ${remoteUrl}...`);
  try {
    const pushResult = await git.push({
      fs,
      http,
      dir: repoDir,
      remote: 'origin',
      ref: 'main',
      force: true,
      onAuth: () => ({
        username: token,
        password: '',
      }),
    });
    console.log('Push successful!', pushResult);
  } catch (err) {
    console.error('Push error:', err);
  }
}

initAndCommit().catch(console.error);
