'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import VoiceRecorder from '@/components/VoiceRecorder';
import { LanguageCode, PatientIntakeInput, TriageResult } from '@/lib/types';
import { HybridTriageEngine } from '@/lib/triageEngine';
import { addToPersistedQueue } from '@/lib/queueStore';
import { generateAnonymousPatientId, generateQueueId } from '@/lib/supabase/auth';
import { 
  HeartPulse, ShieldAlert, ArrowRight, ArrowLeft, Check, 
  Sparkles, AlertCircle, Volume2, User, Clock, Heart, 
  Activity, CheckCircle2, ChevronRight, HelpCircle 
} from 'lucide-react';
import Link from 'next/link';

function PatientIntakeForm() {
  const searchParams = useSearchParams();
  const [anonymousId, setAnonymousId] = useState('');
  const [queueId, setQueueId] = useState('');

  useEffect(() => {
    const qParamAnon = searchParams.get('anonymousId');
    const qParamQueue = searchParams.get('queueId');
    setAnonymousId(qParamAnon || generateAnonymousPatientId());
    setQueueId(qParamQueue || generateQueueId());
  }, [searchParams]);

  const [language, setLanguage] = useState<LanguageCode>('en');
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [age, setAge] = useState<number>(32);
  const [sex, setSex] = useState<'M' | 'F' | 'Other'>('M');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [duration, setDuration] = useState('2 days');
  const [severityRating, setSeverityRating] = useState<number>(5);
  const [functionalImpact, setFunctionalImpact] = useState('');
  
  // Red Flag Screenings (8 Critical Safety Categories)
  const [redFlags, setRedFlags] = useState({
    chestPainOrPressure: false,
    severeBreathlessness: false,
    suddenWeaknessOrSpeechLoss: false,
    uncontrolledBleeding: false,
    lossOfConsciousness: false,
    severeAllergicReaction: false,
    seizureOrConvulsion: false,
    suspectedPoisoningOrOverdose: false
  });
  const [noneOfAboveSelected, setNoneOfAboveSelected] = useState(false);

  // History & Vitals
  const [selectedHistory, setSelectedHistory] = useState<string[]>([]);
  const [customHistory, setCustomHistory] = useState('');
  const [vitals, setVitals] = useState({
    bpSystolic: '',
    bpDiastolic: '',
    spo2: '',
    temp: '',
    heartRate: ''
  });

  // Localization Dictionary
  const t = {
    en: {
      title: 'Patient Intake & Triage Registration',
      subtitle: 'Voice-Guided & Text Registration',
      disclaimer: 'ⓘ LifeLine assists clinic staff in organizing patient intake and priority. It does not provide a medical diagnosis or prescribe treatment. All cases are reviewed by attending healthcare professionals.',
      stepProgress: (curr: number, total: number) => `Question ${curr} of ${total}`,
      languageToggle: 'தமிழ் (Tamil)',
      patientDetails: 'Patient Information',
      nameLabel: 'Full Name (Optional)',
      ageLabel: 'Age (Years)',
      sexLabel: 'Sex',
      male: 'Male',
      female: 'Female',
      other: 'Other',
      step1Title: '1. Chief Complaint',
      step1Subtitle: 'What symptoms or health concern brings you to the clinic today?',
      step2Title: '2. Duration of Symptoms',
      step2Subtitle: 'How long have you been experiencing these symptoms?',
      step3Title: '3. Severity & Impact',
      step3Subtitle: 'How severe is your discomfort? (1 = Mild, 10 = Severe)',
      step4Title: '4. Critical Warning Sign Screening',
      step4Subtitle: 'Please select if you are experiencing any of these acute warning signs right now:',
      step5Title: '5. Medical History & Vitals (Optional)',
      step5Subtitle: 'Any existing medical conditions or recorded vital signs?',
      rfChest: 'Chest pain, tightness, or pressure radiating to arm/jaw',
      rfBreath: 'Severe breathing difficulty or inability to speak full sentences',
      rfNeuro: 'Sudden weakness in face/arm, slurred speech, or loss of balance',
      rfBleed: 'Uncontrolled heavy bleeding or vomiting blood',
      rfFaint: 'Loss of consciousness, fainting, or sudden collapse',
      rfAllergy: 'Sudden swelling of the lips, tongue, throat, or face with difficulty breathing or swallowing',
      rfSeizure: 'Seizure or convulsion happening now, repeated seizures, or seizure without normal recovery',
      rfTox: 'Suspected poisoning, medication overdose, or harmful substance exposure',
      noneOfAbove: 'None of these critical symptoms apply to me',
      nextButton: 'Continue',
      backButton: 'Back',
      submitButton: 'Submit for Clinical Review',
      submitting: 'Processing clinical registration...',
      completedTitle: 'Registration Completed & Queued',
      yourToken: 'Your Clinic Token Number',
      queueStatus: 'You are registered in the clinic priority queue.',
      emergencyAlert: '🚨 CRITICAL WARNING: Immediate Emergency Care Indicated. Please notify the triage nurse or attending staff immediately!',
      sameDayNote: '⏱ Your case is designated for prompt same-day medical review.',
      routineNote: '✓ Your case has been queued for scheduled consultation.',
      viewDoctorQueue: 'Open Doctor Realtime Queue'
    },
    ta: {
      title: 'மருத்துவமனை நோயாளி பதிவு',
      subtitle: 'குரல் வழி மற்றும் நேரடி பதிவு',
      disclaimer: 'ⓘ LifeLine நோயாளிகளின் பதிவை வரிசைப்படுத்த உதவுகிறது. இது மருத்துவ நோய் கண்டறிதலை வழங்காது. உங்கள் விவரங்களை மருத்துவர் பரிசீலிப்பார்.',
      stepProgress: (curr: number, total: number) => `கேள்வி ${curr} / ${total}`,
      languageToggle: 'English',
      patientDetails: 'நோயாளி அடிப்படை விவரங்கள்',
      nameLabel: 'முழு பெயர் (விருப்பத்திற்குரியது)',
      ageLabel: 'வயது',
      sexLabel: 'பாலினம்',
      male: 'ஆண்',
      female: 'பெண்',
      other: 'மற்றவை',
      step1Title: '1. முக்கிய பிரச்சனை / அறிகுறிகள்',
      step1Subtitle: 'இன்று மருத்துவமனைக்கு வர காரணம் என்ன? மைக்ரோஃபோனில் பேசவும் அல்லது தட்டச்சு செய்யவும்.',
      step2Title: '2. அறிகுறிகள் எத்தனை நாட்களாக உள்ளன?',
      step2Subtitle: 'இந்த உபாதை எப்போது தொடங்கியது?',
      step3Title: '3. வலியின் தீவிரம்',
      step3Subtitle: 'உங்கள் வலி எவ்வளவு தீவிரமாக உள்ளது? (1 = குறைவு, 10 = மிக அதிகம்)',
      step4Title: '4. அவசர எச்சரிக்கை அறிகுறிகள்',
      step4Subtitle: 'கீழே உள்ளவற்றில் ஏதேனும் அவசர அறிகுறி உங்களுக்கு இப்போது உள்ளதா?',
      step5Title: '5. முந்தைய நோய்கள் & உடலியல் அளவுகள்',
      step5Subtitle: 'உங்களுக்கு ஏற்கனவே ஏதேனும் நீண்டகால நோய்கள் உள்ளதா?',
      rfChest: 'நெஞ்சு வலி, பாரம் அல்லது இடது கைக்கு பரவும் வலி',
      rfBreath: 'கடுமையான மூச்சுத் திணறல்',
      rfNeuro: 'திடீர் பக்கவாதம், முகம்/கை பலவீனம், பேச்சு குளறல்',
      rfBleed: 'அதிக ரத்தப்போக்கு அல்லது ரத்தம் கக்குதல்',
      rfFaint: 'திடீர் மயக்கம் அல்லது சுயநினைவு இழப்பு',
      rfAllergy: 'உதடுகள், நாக்கு, தொண்டை அல்லது முகத்தில் திடீர் வீக்கம் மற்றும் மூச்சுத்திணறல் / விழுங்குவதில் சிரமம்',
      rfSeizure: 'தற்போது ஏற்படும் வலிப்பு, தொடர் வலிப்புகள் அல்லது இயல்பு நிலைக்கு திரும்பாத வலிப்பு',
      rfTox: 'விஷமுறிவு / விஷம் அருந்துதல், அளவுக்கு அதிகமான மருந்து உட்கொள்ளுதல் அல்லது ஆபத்தான நச்சுப் பொருள் பாதிப்பு',
      noneOfAbove: 'மேற்கண்ட அவசர அறிகுறிகள் எதுவும் எனக்கு இல்லை',
      nextButton: 'அடுத்து',
      backButton: 'பின்செல்க',
      submitButton: 'பதிவைச் சமர்ப்பிக்கவும்',
      submitting: 'பதிவு சரிபார்க்கப்படுகிறது...',
      completedTitle: 'பதிவு வெற்றிகரமாக முடிந்தது',
      yourToken: 'உங்கள் டோக்கன் எண்',
      queueStatus: 'மருத்துவர் பார்வைக்கு பதிவு அனுப்பப்பட்டது.',
      emergencyAlert: '🚨 அவசர எச்சரிக்கை: தீவிர சிகிச்சை தேவைப்படுகிறது. உடனடியாக அவசர பிரிவை அணுகவும்!',
      sameDayNote: '⏱ இன்றே உங்கள் பரிசோதனை விரைவாக நடைபெறும்.',
      routineNote: '✓ உங்கள் முறைப்படி மருத்துவர் அழைப்பார்.',
      viewDoctorQueue: 'மருத்துவர் திரைக்குச் செல்க'
    }
  }[language];

  const handleNext = () => {
    if (currentStep < 5) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const toggleRedFlag = (key: keyof typeof redFlags) => {
    setRedFlags(prev => {
      const nextVal = !prev[key];
      if (nextVal) {
        setNoneOfAboveSelected(false);
      }
      return { ...prev, [key]: nextVal };
    });
  };

  const handleNoneOfAbove = () => {
    setNoneOfAboveSelected(true);
    setRedFlags({
      chestPainOrPressure: false,
      severeBreathlessness: false,
      suddenWeaknessOrSpeechLoss: false,
      uncontrolledBleeding: false,
      lossOfConsciousness: false,
      severeAllergicReaction: false,
      seizureOrConvulsion: false,
      suspectedPoisoningOrOverdose: false
    });
  };

  const toggleHistoryItem = (item: string) => {
    setSelectedHistory(prev => 
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);

    const historyAll = [...selectedHistory];
    if (customHistory.trim()) {
      historyAll.push(customHistory.trim());
    }

    const payload: PatientIntakeInput = {
      id: anonymousId || undefined,
      name: name.trim() || anonymousId || undefined,
      age: Number(age) || 30,
      sex,
      language,
      chiefComplaintText: chiefComplaint || (language === 'ta' ? 'உடல் சோர்வு மற்றும் வலி' : 'General bodily discomfort'),
      duration,
      severityRating,
      functionalImpact,
      redFlagsScreening: redFlags,
      medicalHistory: historyAll,
      vitals: {
        bpSystolic: vitals.bpSystolic ? Number(vitals.bpSystolic) : undefined,
        bpDiastolic: vitals.bpDiastolic ? Number(vitals.bpDiastolic) : undefined,
        spo2: vitals.spo2 ? Number(vitals.spo2) : undefined,
        temp: vitals.temp ? Number(vitals.temp) : undefined,
        heartRate: vitals.heartRate ? Number(vitals.heartRate) : undefined,
      }
    };

    try {
      // 1. Evaluate via existing Hybrid Triage Engine
      const result = await HybridTriageEngine.evaluateIntake(payload);
      if (anonymousId) {
        result.patientId = anonymousId;
        result.patient.name = anonymousId;
      }
      if (queueId) {
        result.tokenNumber = queueId;
      }

      // 2. Persist to shared localStorage queue as cross-tab fallback
      addToPersistedQueue(result);

      // 3. Persist to PostgreSQL / Supabase queue API
      try {
        await fetch('/api/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            anonymousPatientId: anonymousId || result.patientId,
            queueId: queueId || result.tokenNumber,
            triageResult: result,
            sessionId: result.sessionId,
          })
        });
      } catch (e) {
        console.warn('API sync fallback handled locally:', e);
      }

      setTriageResult(result);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      
      {/* Top Header & Language Selector */}
      <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">{t.title}</h1>
            <p className="text-xs text-slate-500">{t.subtitle}</p>
          </div>
        </div>

        {/* Tamil / English Toggle Button */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
          className="px-3.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100/80 text-blue-800 font-bold text-xs border border-blue-200 shadow-2xs transition-all flex items-center gap-1.5"
        >
          <Volume2 className="w-3.5 h-3.5 text-blue-600" />
          {t.languageToggle}
        </button>
      </div>

      {/* Mandatory Safety Banner */}
      <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-amber-900 text-xs font-medium flex items-center gap-2.5 shadow-2xs">
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
        <span>{t.disclaimer}</span>
      </div>

      {/* Main Flow or Completed Screen */}
      {!triageResult ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          
          {/* Progress Bar Header */}
          <div className="px-6 pt-5 pb-3 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
              <span>{t.stepProgress(currentStep, 5)}</span>
              <span className="text-blue-700 font-bold">{Math.round((currentStep / 5) * 100)}% Completed</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-300 rounded-full"
                style={{ width: `${(currentStep / 5) * 100}%` }}
              />
            </div>
          </div>

          <div className="p-6 space-y-6">

            {/* STEP 1: Chief Complaint (Voice First) */}
            {currentStep === 1 && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.step1Title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.step1Subtitle}</p>
                </div>

                {/* Patient Demographics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      {t.nameLabel}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      {t.ageLabel} *
                    </label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(Math.max(0, Number(e.target.value)))}
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      min={0}
                      max={120}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      {t.sexLabel} *
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(['M', 'F', 'Other'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSex(s)}
                          className={`py-2 text-xs font-bold rounded-lg border text-center transition-all ${
                            sex === s
                              ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {s === 'M' ? t.male : s === 'F' ? t.female : t.other}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Voice Input Component */}
                <VoiceRecorder
                  language={language}
                  onTranscriptConfirmed={(tr) => setChiefComplaint(tr)}
                />

                {/* Direct Text Fallback */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    {language === 'ta' ? 'அல்லது இங்கே எழுதவும்:' : 'Or describe in text directly:'}
                  </label>
                  <textarea
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder={language === 'ta' ? 'உங்கள் அறிகுறிகளை விவரிக்கவும்...' : 'Describe what symptoms you have...'}
                    rows={2}
                    className="w-full text-sm p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  />
                </div>
              </div>
            )}

            {/* STEP 2: Duration */}
            {currentStep === 2 && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.step2Title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.step2Subtitle}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: '< 2 Hours', ta: '< 2 மணி நேரம்' },
                    { label: '24 Hours / 1 Day', ta: '24 மணி நேரம்' },
                    { label: '2 - 3 Days', ta: '2 - 3 நாட்கள்' },
                    { label: '1 - 2 Weeks', ta: '1 - 2 வாரங்கள்' },
                    { label: '> 1 Month', ta: '> 1 மாதம்' },
                    { label: 'Chronic (Refill)', ta: 'வழக்கமான மருந்து' },
                  ].map((dur) => (
                    <button
                      key={dur.label}
                      type="button"
                      onClick={() => setDuration(dur.label)}
                      className={`p-4 rounded-xl border text-center transition-all ${
                        duration === dur.label
                          ? 'bg-blue-50 border-blue-600 text-blue-900 ring-2 ring-blue-500 font-bold shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Clock className="w-5 h-5 mx-auto mb-1.5 text-blue-600" />
                      <div className="text-xs font-bold">{language === 'ta' ? dur.ta : dur.label}</div>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    {language === 'ta' ? 'குறிப்பிட்ட கால அளவு (விருப்பத்திற்குரியது):' : 'Custom Duration Description (Optional):'}
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full text-sm p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* STEP 3: Severity & Functional Impact */}
            {currentStep === 3 && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.step3Title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.step3Subtitle}</p>
                </div>

                {/* Visual Scale 1 - 10 */}
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
                    <span>1 (Mild / லேசானது)</span>
                    <span className="text-2xl font-black text-blue-700 px-4 py-1 bg-white rounded-xl border border-blue-200 shadow-xs">
                      {severityRating} / 10
                    </span>
                    <span>10 (Unbearable / மிகக் கடுமையானது)</span>
                  </div>

                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={severityRating}
                    onChange={(e) => setSeverityRating(Number(e.target.value))}
                    className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />

                  <div className="grid grid-cols-5 gap-1 text-[11px] font-bold text-slate-600">
                    <span className={severityRating <= 2 ? 'text-emerald-700 font-extrabold' : ''}>1-2 Mild</span>
                    <span className={severityRating >= 3 && severityRating <= 4 ? 'text-blue-700 font-extrabold' : ''}>3-4 Moderate</span>
                    <span className={severityRating >= 5 && severityRating <= 6 ? 'text-amber-700 font-extrabold' : ''}>5-6 Distressing</span>
                    <span className={severityRating >= 7 && severityRating <= 8 ? 'text-orange-700 font-extrabold' : ''}>7-8 Severe</span>
                    <span className={severityRating >= 9 ? 'text-rose-700 font-extrabold' : ''}>9-10 Critical</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    {language === 'ta' ? 'உங்கள் அன்றாட வேலைகளை இந்த வலி பாதிக்கிறதா?' : 'Does this prevent you from walking, working, or sleeping?'}
                  </label>
                  <input
                    type="text"
                    value={functionalImpact}
                    onChange={(e) => setFunctionalImpact(e.target.value)}
                    placeholder={language === 'ta' ? 'எ.கா. நடக்க சிரமமாக உள்ளது, படுக்க முடியவில்லை...' : 'e.g., Unable to walk comfortably, difficulty sleeping...'}
                    className="w-full text-sm p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* STEP 4: Critical Warning Sign Screening */}
            {currentStep === 4 && (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-rose-600" />
                    <h2 className="text-base font-bold text-slate-900">{t.step4Title}</h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{t.step4Subtitle}</p>
                </div>

                <div className="space-y-2.5">
                  {[
                    { key: 'chestPainOrPressure' as const, label: t.rfChest },
                    { key: 'severeBreathlessness' as const, label: t.rfBreath },
                    { key: 'suddenWeaknessOrSpeechLoss' as const, label: t.rfNeuro },
                    { key: 'uncontrolledBleeding' as const, label: t.rfBleed },
                    { key: 'lossOfConsciousness' as const, label: t.rfFaint },
                    { key: 'severeAllergicReaction' as const, label: t.rfAllergy },
                    { key: 'seizureOrConvulsion' as const, label: t.rfSeizure },
                    { key: 'suspectedPoisoningOrOverdose' as const, label: t.rfTox },
                  ].map((rf) => (
                    <div
                      key={rf.key}
                      onClick={() => toggleRedFlag(rf.key)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                        redFlags[rf.key]
                          ? 'bg-red-50 border-red-400 text-red-950 shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={redFlags[rf.key]}
                          onChange={() => {}}
                          className="w-5 h-5 text-red-600 rounded-md border-slate-300 focus:ring-red-500 cursor-pointer"
                        />
                        <span className="text-xs font-semibold leading-snug">{rf.label}</span>
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ml-2 ${
                        redFlags[rf.key]
                          ? 'bg-red-200 text-red-900 border-red-300 font-bold'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}>
                        {redFlags[rf.key] ? 'Selected' : 'Warning Sign'}
                      </span>
                    </div>
                  ))}

                  {/* Mutually Exclusive "None of these" option */}
                  <div
                    onClick={handleNoneOfAbove}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between mt-3 ${
                      noneOfAboveSelected
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950 shadow-xs'
                        : 'bg-slate-50/80 border-slate-200 hover:bg-slate-100/80 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={noneOfAboveSelected}
                        onChange={() => {}}
                        className="w-5 h-5 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span className="text-xs font-semibold">{t.noneOfAbove}</span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-emerald-700 border border-emerald-200 shrink-0 ml-2">
                      Clear / None
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: Medical History & Vitals */}
            {currentStep === 5 && (
              <div className="space-y-5 animate-in fade-in duration-150">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.step5Title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.step5Subtitle}</p>
                </div>

                {/* Common Chronic Conditions Checklist */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    {language === 'ta' ? 'முந்தைய மருத்துவ வரலாறு:' : 'Select any chronic conditions:'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      'Diabetes Mellitus',
                      'Hypertension',
                      'Asthma / COPD',
                      'Cardiac Disease',
                      'Hypothyroidism',
                      'Kidney Disease'
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleHistoryItem(item)}
                        className={`p-2.5 text-xs font-semibold rounded-xl border text-left transition-all ${
                          selectedHistory.includes(item)
                            ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Optional Vitals Entry */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-blue-600" />
                    {language === 'ta' ? 'உடலியல் அளவுகள் (தெரிந்தால் நிரப்பவும்):' : 'Vital Signs (If measured at clinic intake desk):'}
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">BP Systolic</label>
                      <input
                        type="number"
                        placeholder="120"
                        value={vitals.bpSystolic}
                        onChange={(e) => setVitals({ ...vitals, bpSystolic: e.target.value })}
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">BP Diastolic</label>
                      <input
                        type="number"
                        placeholder="80"
                        value={vitals.bpDiastolic}
                        onChange={(e) => setVitals({ ...vitals, bpDiastolic: e.target.value })}
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">SpO2 (%)</label>
                      <input
                        type="number"
                        placeholder="98"
                        value={vitals.spo2}
                        onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Temp (°C)</label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="37.0"
                        value={vitals.temp}
                        onChange={(e) => setVitals({ ...vitals, temp: e.target.value })}
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Bottom Action Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-all flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t.backButton}
              </button>
            ) : <div />}

            <button
              type="button"
              onClick={handleNext}
              disabled={isSubmitting}
              className="px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>{t.submitting}</span>
              ) : currentStep === 5 ? (
                <>
                  <span>{t.submitButton}</span>
                  <Check className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>{t.nextButton}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

        </div>
      ) : (
        /* Completion Screen */
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card text-center space-y-6 animate-in zoom-in-95 duration-200">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{t.completedTitle}</h2>
            <p className="text-xs text-slate-500 mt-1">{t.queueStatus}</p>
          </div>

          {/* Token Card */}
          <div className="bg-slate-900 text-white p-6 rounded-2xl max-w-sm mx-auto shadow-elevated border border-slate-800">
            <span className="text-[11px] font-bold text-cyan-400 uppercase tracking-widest block">
              {t.yourToken}
            </span>
            <div className="text-4xl font-black tracking-tight text-white my-2 font-mono">
              {triageResult.tokenNumber}
            </div>
            <span className="text-xs text-slate-400">
              Assigned to: {triageResult.patient.name} ({triageResult.patient.age}y)
            </span>
          </div>

          {/* Triage Priority Banner */}
          <div className={`p-4 rounded-xl border max-w-md mx-auto text-xs font-medium ${
            triageResult.priority === 'EMERGENCY'
              ? 'bg-red-50 border-red-300 text-red-900 emergency-pulse font-bold'
              : triageResult.priority === 'SAME_DAY'
              ? 'bg-orange-50 border-orange-300 text-orange-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}>
            {triageResult.priority === 'EMERGENCY' && t.emergencyAlert}
            {triageResult.priority === 'SAME_DAY' && t.sameDayNote}
            {triageResult.priority === 'ROUTINE' && t.routineNote}
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTriageResult(null);
                setCurrentStep(1);
                setName('');
                setChiefComplaint('');
                setSelectedHistory([]);
                setCustomHistory('');
                setNoneOfAboveSelected(false);
                setRedFlags({
                  chestPainOrPressure: false,
                  severeBreathlessness: false,
                  suddenWeaknessOrSpeechLoss: false,
                  uncontrolledBleeding: false,
                  lossOfConsciousness: false,
                  severeAllergicReaction: false,
                  seizureOrConvulsion: false,
                  suspectedPoisoningOrOverdose: false
                });
              }}
              className="px-5 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
            >
              Start New Patient Intake
            </button>

            <Link
              href="/doctor"
              className="px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-all flex items-center gap-1.5"
            >
              {t.viewDoctorQueue}
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

    </div>
  );
}

export default function PatientIntakePage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-12 text-center text-slate-500"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div><p className="text-xs font-semibold">Loading patient intake...</p></div>}>
      <PatientIntakeForm />
    </Suspense>
  );
}

