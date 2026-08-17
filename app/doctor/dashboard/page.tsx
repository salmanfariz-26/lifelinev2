'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TriageResult, PriorityLevel } from '@/lib/types';
import { generateInitialPatients, sortQueue, INITIAL_DOCTOR_LIST } from '@/lib/mockData';
import { getPersistedQueue } from '@/lib/queueStore';
import { AudioSynthesisService } from '@/lib/audioSynthesis';
import { createClient } from '@/lib/supabase/client';
import DoctorOverrideModal from '@/components/DoctorOverrideModal';
import DeletePatientModal from '@/components/DeletePatientModal';
import ScenarioBenchmarkDrawer from '@/components/ScenarioBenchmarkDrawer';
import { 
  Stethoscope, ShieldAlert, Clock, CheckCircle2, Volume2, 
  VolumeX, Play, Square, Filter, Search, RefreshCw, AlertTriangle, 
  ShieldCheck, Sparkles, Layers, UserCheck, Activity, Eye, ArrowUpDown, ChevronRight, FileText,
  LogOut, Trash2
} from 'lucide-react';

interface AuthDoctorState {
  id: string;
  name: string;
  specialization: string;
  specialtyCode: string;
}

export default function DoctorDashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [patients, setPatients] = useState<TriageResult[]>([]);
  const [activeDoctor, setActiveDoctor] = useState<AuthDoctorState>({
    id: 'doc_101',
    name: 'Dr. Selvi Ramanathan',
    specialization: 'Emergency Medicine',
    specialtyCode: 'EMERGENCY_MEDICINE'
  });
  const [filterPriority, setFilterPriority] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatientForOverride, setSelectedPatientForOverride] = useState<TriageResult | null>(null);
  const [selectedPatientForDelete, setSelectedPatientForDelete] = useState<TriageResult | null>(null);
  const [isBenchmarkDrawerOpen, setIsBenchmarkDrawerOpen] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleDeleteSuccess = (deletedSessionId: string) => {
    setPatients(prev => {
      const updated = prev.filter(p => 
        p.sessionId !== deletedSessionId && 
        p.patientId !== deletedSessionId && 
        p.patient?.id !== deletedSessionId
      );
      return sortQueue(updated);
    });
    setSelectedPatientForDelete(null);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  // Load authenticated doctor's profile & persistent queue from Supabase
  const loadDoctorQueue = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch authenticated doctor info
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, name, role, specialization')
          .eq('id', user.id)
          .single();

        if (profile) {
          const { data: docData } = await supabase
            .from('doctors')
            .select('specialty_id, specialties(name, code)')
            .eq('id', user.id)
            .single();

          const specName = profile.specialization || (docData?.specialties as any)?.name || 'General Medicine';
          const specCode = (docData?.specialties as any)?.code || specName.toUpperCase().replace(/\s+/g, '_');

          setActiveDoctor({
            id: user.id,
            name: profile.name || 'Attending Physician',
            specialization: specName,
            specialtyCode: specCode
          });
        }
      }

      // 2. Fetch queue from Supabase via API
      let loadedFromSupabase = false;
      const res = await fetch('/api/queue');
      if (res.ok) {
        const data = await res.json();
        if (data.queue && data.queue.length > 0) {
          // Map Supabase records to TriageResult structure
          const mapped: TriageResult[] = data.queue.map((item: any) => {
            const tr = Array.isArray(item.triage_records) && item.triage_records.length > 0
              ? item.triage_records[0]
              : item.triage_records || {};

            return {
              sessionId: item.id || tr.id,
              patientId: item.anonymous_patient_id,
              tokenNumber: tr.token_number || item.queue_id || item.anonymous_patient_id,
              timestamp: item.arrived_at || tr.created_at || new Date().toISOString(),
              patient: {
                id: item.anonymous_patient_id,
                name: item.anonymous_patient_id,
                age: tr.age || 45,
                sex: tr.sex || 'M',
                language: tr.language || 'en'
              },
              summary: {
                line1ChiefComplaint: tr.summary_line1_chief_complaint || tr.chief_complaint || 'Clinical review',
                line2DurationAndVitals: tr.summary_line2_duration_vitals || `${tr.duration || 'Acute'} | Vitals Recorded`,
                line3RedFlags: Array.isArray(tr.summary_line3_red_flags) ? tr.summary_line3_red_flags : (tr.summary_line3_red_flags ? [tr.summary_line3_red_flags] : ['None detected']),
                line4RelevantHistory: Array.isArray(tr.summary_line4_relevant_history) ? tr.summary_line4_relevant_history : (tr.summary_line4_relevant_history ? [tr.summary_line4_relevant_history] : ['None reported']),
                line5PriorityRationale: tr.summary_line5_priority_rationale || 'Prioritized based on clinical safety standards.'
              },
              priority: item.priority || tr.priority || 'ROUTINE',
              decisionSource: tr.decision_source || 'HARDCODED_RULE_L1',
              ruleIds: tr.rule_ids || [],
              aiDowngradeAllowed: tr.ai_downgrade_allowed ?? true,
              uncertaintyFlag: tr.uncertainty_flag ?? false,
              promptInjectionDetected: tr.prompt_injection_detected ?? false,
              rawInput: {
                age: tr.age || 45,
                sex: tr.sex || 'M',
                language: tr.language || 'en',
                chiefComplaintText: tr.chief_complaint || '',
                duration: tr.duration || '',
                severityRating: tr.severity_rating || 5,
                redFlagsScreening: {
                  chestPainOrPressure: false,
                  severeBreathlessness: false,
                  suddenWeaknessOrSpeechLoss: false,
                  uncontrolledBleeding: false,
                  lossOfConsciousness: false,
                  severeAllergicReaction: false,
                  seizureOrConvulsion: false,
                  suspectedPoisoningOrOverdose: false,
                },
                medicalHistory: tr.medical_history || []
              },
              layer1Output: {
                redFlagDetected: (tr.rule_ids && tr.rule_ids.length > 0),
                triggeredRules: [],
                forcedPriority: item.priority === 'EMERGENCY' ? 'EMERGENCY' : null,
                aiDowngradeAllowed: tr.ai_downgrade_allowed ?? true,
                layerRationale: tr.summary_line5_priority_rationale || ''
              },
              layer3Output: {
                sanitized: true,
                promptInjectionDetected: tr.prompt_injection_detected ?? false,
                injectionFlags: [],
                uncertaintyEscalated: tr.uncertainty_flag ?? false,
                finalPriority: item.priority,
                finalRationale: tr.summary_line5_priority_rationale || '',
                decisionSource: tr.decision_source || 'HARDCODED_RULE_L1',
                ruleIds: tr.rule_ids || [],
                passedZeroDiagnosisCheck: true,
                passedZeroMedicationCheck: true
              },
              status: item.status || 'QUEUED'
            };
          });

          // Merge with mock scenarios for demonstration if needed
          const initial = await generateInitialPatients();
          const liveIds = new Set(mapped.map(p => p.patientId));
          const mockFiltered = initial.filter(p => !liveIds.has(p.patientId) && !liveIds.has(p.sessionId));

          setPatients(sortQueue([...mapped, ...mockFiltered]));
          loadedFromSupabase = true;
        }
      }

      if (!loadedFromSupabase) {
        // Fallback to demo generator + localStorage bridge
        const initial = await generateInitialPatients();
        const persisted = getPersistedQueue();
        const seedIds = new Set(initial.map(p => p.sessionId));
        const newlySubmitted = persisted.filter(p => !seedIds.has(p.sessionId));
        setPatients(sortQueue([...initial, ...newlySubmitted]));
      }

    } catch (err) {
      console.error('Failed to load doctor queue:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDoctorQueue();

    // Supabase Realtime Subscription for instantaneous updates
    const channel = supabase
      .channel('doctor_realtime_queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_entries' }, () => {
        loadDoctorQueue();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'doctor_overrides' }, () => {
        loadDoctorQueue();
      })
      .subscribe();

    // Cross-tab storage fallback
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== 'lifeline_patient_queue_v1') return;
      loadDoctorQueue();
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Audio briefing handler
  const handleToggleAudio = (patient: TriageResult) => {
    if (playingAudioId === patient.sessionId) {
      AudioSynthesisService.stop();
      setPlayingAudioId(null);
    } else {
      AudioSynthesisService.stop();
      setPlayingAudioId(patient.sessionId);
      AudioSynthesisService.playCaseBriefing(
        patient,
        () => setPlayingAudioId(null),
        () => setPlayingAudioId(null)
      );
    }
  };

  const handleOverrideSuccess = (updatedPatient: TriageResult) => {
    setPatients(prev => {
      const updatedList = prev.map(p => p.sessionId === updatedPatient.sessionId ? updatedPatient : p);
      return sortQueue(updatedList);
    });
  };

  const handleInjectBenchmarkCase = (newPatient: TriageResult) => {
    setPatients(prev => {
      const exists = prev.some(p => p.sessionId === newPatient.sessionId);
      if (exists) {
        return sortQueue(prev.map(p => p.sessionId === newPatient.sessionId ? newPatient : p));
      }
      return sortQueue([newPatient, ...prev]);
    });
  };

  const handleUpdateStatus = (sessionId: string, newStatus: TriageResult['status']) => {
    setPatients(prev => 
      prev.map(p => p.sessionId === sessionId ? { ...p, status: newStatus } : p)
    );
  };

  // Metrics computation from real queue
  const totalCount = patients.length;
  const emergencyCount = patients.filter(p => p.priority === 'EMERGENCY').length;
  const sameDayCount = patients.filter(p => p.priority === 'SAME_DAY').length;
  const routineCount = patients.filter(p => p.priority === 'ROUTINE').length;
  const aiEscalationsCount = patients.filter(p => p.decisionSource === 'SAFETY_VALIDATOR_L3_ESCALATION').length;
  const doctorOverridesCount = patients.filter(p => p.decisionSource === 'DOCTOR_MANUAL_OVERRIDE' || p.doctorOverride?.overridden).length;

  // Filter & Search
  const filteredPatients = patients.filter(p => {
    if (filterPriority !== 'ALL' && p.priority !== filterPriority) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = p.patient.name.toLowerCase().includes(q);
      const matchToken = p.tokenNumber.toLowerCase().includes(q);
      const matchComplaint = p.summary.line1ChiefComplaint.toLowerCase().includes(q);
      const matchHistory = p.summary.line4RelevantHistory.some(h => h.toLowerCase().includes(q));
      return matchName || matchToken || matchComplaint || matchHistory;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Top Clinical Header & Controls */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">Clinician Triage Command Center</h1>
              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Live Realtime
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Logged in: <strong className="text-slate-800">{activeDoctor.name}</strong> • Department: <span className="text-blue-700 font-semibold">{activeDoctor.specialization}</span>
            </p>
          </div>
        </div>

        {/* Doctor Session Selector & Benchmark Drawer Trigger */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Active Clinician Badge */}
          <div className="flex items-center gap-2 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 text-xs font-semibold text-blue-900">
            <UserCheck className="w-4 h-4 text-blue-700" />
            <span>{activeDoctor.specialization}</span>
          </div>

          <button
            onClick={loadDoctorQueue}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Refresh Queue"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Test Benchmark Drawer Trigger */}
          <button
            onClick={() => setIsBenchmarkDrawerOpen(true)}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 transition-all border border-slate-800"
          >
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Scenario Simulator</span>
          </button>

          {/* Doctor Logout Button */}
          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="px-3.5 py-2 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-700 text-xs font-bold rounded-xl shadow-2xs flex items-center gap-1.5 transition-all border border-slate-200 disabled:opacity-50"
            title="Sign out of doctor session"
            id="doctor-logout-btn"
          >
            <LogOut className="w-3.5 h-3.5 text-slate-500 hover:text-red-600" />
            <span>{isLoggingOut ? 'Signing out...' : 'Logout'}</span>
          </button>
        </div>
      </div>

      {/* Top Realtime Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        
        {/* Total Active */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Active</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalCount}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Patients in clinic</div>
        </div>

        {/* Emergency Count */}
        <div className="bg-red-50/70 p-4 rounded-xl border border-red-200 shadow-2xs">
          <div className="text-[11px] font-bold text-red-700 uppercase tracking-wider flex items-center gap-1">
            <span>⚠ EMERGENCY</span>
          </div>
          <div className="text-2xl font-black text-red-900 mt-1">{emergencyCount}</div>
          <div className="text-[10px] text-red-600 font-medium mt-0.5">Immediate Attention</div>
        </div>

        {/* Same-Day Count */}
        <div className="bg-orange-50/70 p-4 rounded-xl border border-orange-200 shadow-2xs">
          <div className="text-[11px] font-bold text-orange-700 uppercase tracking-wider flex items-center gap-1">
            <span>⏱ SAME-DAY</span>
          </div>
          <div className="text-2xl font-black text-orange-900 mt-1">{sameDayCount}</div>
          <div className="text-[10px] text-orange-600 font-medium mt-0.5">Clinical Evaluation</div>
        </div>

        {/* Routine Count */}
        <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-2xs">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
            <span>✓ ROUTINE</span>
          </div>
          <div className="text-2xl font-black text-emerald-900 mt-1">{routineCount}</div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5">Scheduled Turn</div>
        </div>

        {/* Safety Escalations */}
        <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200 shadow-2xs">
          <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-amber-600" />
            <span>Escalations</span>
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1">{aiEscalationsCount}</div>
          <div className="text-[10px] text-amber-700 font-medium mt-0.5">Safety Guard Intercepts</div>
        </div>

        {/* Doctor Overrides */}
        <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-200 shadow-2xs">
          <div className="text-[11px] font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1">
            <UserCheck className="w-3 h-3 text-blue-600" />
            <span>Overrides</span>
          </div>
          <div className="text-2xl font-black text-blue-900 mt-1">{doctorOverridesCount}</div>
          <div className="text-[10px] text-blue-700 font-medium mt-0.5">Physician Adjusted</div>
        </div>

      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Priority Tabs */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
          {['ALL', 'EMERGENCY', 'SAME_DAY', 'ROUTINE'].map((pri) => (
            <button
              key={pri}
              onClick={() => setFilterPriority(pri)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                filterPriority === pri
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {pri === 'ALL' ? 'All Patients' : pri.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by token, name, complaint..."
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Realtime Patient Queue Cards List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span>Prioritized Queue (Emergency → Same-Day → Routine)</span>
            <span className="text-slate-400 font-normal">({filteredPatients.length} cases)</span>
          </div>
          <span className="text-[11px] text-blue-700 font-semibold lowercase">
            sorted by clinical priority, then fifo timestamp
          </span>
        </div>

        {filteredPatients.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
            <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold">No patients matching current filter.</p>
            <p className="text-xs text-slate-400 mt-1">Select another tab or run the scenario simulator.</p>
          </div>
        ) : (
          filteredPatients.map((patient) => {
            const isPlaying = playingAudioId === patient.sessionId;
            const isEmergency = patient.priority === 'EMERGENCY';
            const isSameDay = patient.priority === 'SAME_DAY';
            const isRoutine = patient.priority === 'ROUTINE';

            return (
              <div
                key={patient.sessionId}
                className={`bg-white rounded-2xl border transition-all shadow-card overflow-hidden ${
                  isEmergency
                    ? 'border-red-300 ring-1 ring-red-200'
                    : isSameDay
                    ? 'border-orange-200'
                    : 'border-slate-200'
                }`}
              >
                {/* Card Header Bar */}
                <div className={`px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
                  isEmergency ? 'bg-[#FEF2F2] border-[#FECACA]' :
                  isSameDay ? 'bg-[#FFF7ED] border-[#FED7AA]' :
                  'bg-[#F0FDF4] border-[#BBF7D0]'
                }`}>
                  
                  {/* Left: Token & Demographics */}
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-lg font-mono font-black text-sm ${
                      isEmergency ? 'bg-red-800 text-white shadow-2xs' :
                      isSameDay ? 'bg-orange-800 text-white' :
                      'bg-emerald-800 text-white'
                    }`}>
                      {patient.tokenNumber}
                    </span>
                    <div>
                      <Link 
                        href={`/doctor/patient/${patient.patientId || patient.sessionId}`}
                        className="font-bold text-slate-900 text-sm hover:text-blue-700 hover:underline flex items-center gap-1"
                      >
                        <span>{patient.patient.name}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </Link>
                      <span className="text-xs text-slate-500">
                        {patient.patient.age} yrs • {patient.patient.sex} • Language: {patient.patient.language.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Right: Priority Badge, Decision Source, and 30s Audio Player */}
                  <div className="flex items-center gap-2">
                    
                    {/* 30-Second Synthetic Audio Summary Player */}
                    <button
                      type="button"
                      onClick={() => handleToggleAudio(patient)}
                      title="Play 30-Second Clinician Audio Briefing"
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs ${
                        isPlaying
                          ? 'bg-slate-900 text-cyan-300 animate-pulse'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-cyan-300 text-cyan-300" />
                          <span>Stop Briefing</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-cyan-600" />
                          <span>30s Audio Brief</span>
                        </>
                      )}
                    </button>

                    {/* Priority Level Pill */}
                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1.5 border shadow-2xs ${
                      isEmergency ? 'bg-red-100 text-red-900 border-red-300' :
                      isSameDay ? 'bg-orange-100 text-orange-900 border-orange-300' :
                      'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}>
                      {isEmergency && '⚠ EMERGENCY'}
                      {isSameDay && '⏱ SAME-DAY'}
                      {isRoutine && '✓ ROUTINE'}
                    </span>

                    {/* Patient Detail Link */}
                    <Link
                      href={`/doctor/patient/${patient.patientId || patient.sessionId}`}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs transition-colors flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Chart & Notes</span>
                    </Link>

                    {/* One-Tap Override Button */}
                    <button
                      type="button"
                      onClick={() => setSelectedPatientForOverride(patient)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>Doctor Override</span>
                    </button>

                    {/* Delete Patient Action */}
                    <button
                      type="button"
                      onClick={() => setSelectedPatientForDelete(patient)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 shadow-2xs transition-colors flex items-center gap-1"
                      title="Delete Patient Case"
                      id={`delete-patient-${patient.tokenNumber || patient.sessionId}`}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-red-600" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* 5-Line Structured Summary Body */}
                <div className="p-5 space-y-3 bg-white">
                  
                  {/* Line 1: Chief Complaint */}
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-bold text-slate-500 w-36 shrink-0 uppercase tracking-wide">
                      1. Chief Complaint:
                    </span>
                    <span className="font-bold text-slate-900 text-sm leading-snug">
                      {patient.summary.line1ChiefComplaint}
                    </span>
                  </div>

                  {/* Line 2: Duration & Vitals */}
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-bold text-slate-500 w-36 shrink-0 uppercase tracking-wide">
                      2. Duration & Vitals:
                    </span>
                    <span className="font-mono font-medium text-slate-700 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
                      {patient.summary.line2DurationAndVitals}
                    </span>
                  </div>

                  {/* Line 3: Red Flags Detected */}
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-bold text-slate-500 w-36 shrink-0 uppercase tracking-wide">
                      3. Red Flags Detected:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {patient.summary.line3RedFlags.map((flag, idx) => (
                        <span
                          key={idx}
                          className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                            flag.includes('RF_') || flag.includes('Pediatric') || flag.includes('INJECTION')
                              ? 'bg-red-100 text-red-900 border border-red-200'
                              : flag === 'None detected'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Line 4: Relevant Medical History */}
                  <div className="flex items-start gap-2 text-xs">
                    <span className="font-bold text-slate-500 w-36 shrink-0 uppercase tracking-wide">
                      4. Relevant History:
                    </span>
                    <span className="text-slate-700 font-medium">
                      {patient.summary.line4RelevantHistory.join(', ')}
                    </span>
                  </div>

                  {/* Line 5: Priority Rationale & Governance Layer Badge */}
                  <div className="flex items-start gap-2 text-xs pt-1 border-t border-slate-100">
                    <span className="font-bold text-slate-500 w-36 shrink-0 uppercase tracking-wide">
                      5. Priority Rationale:
                    </span>
                    <div className="flex-1 space-y-1">
                      <p className="text-slate-800 font-semibold">
                        "{patient.summary.line5PriorityRationale}"
                      </p>

                      {/* Decision Governance Badge */}
                      <div className="flex items-center gap-2 pt-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          patient.decisionSource === 'HARDCODED_RULE_L1'
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : patient.decisionSource === 'SAFETY_VALIDATOR_L3_ESCALATION'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : patient.decisionSource === 'DOCTOR_MANUAL_OVERRIDE'
                            ? 'bg-blue-100 text-blue-800 border border-blue-200'
                            : 'bg-blue-50 text-blue-800 border border-blue-200'
                        }`}>
                          Source: {
                            patient.decisionSource === 'HARDCODED_RULE_L1' ? 'Critical Red-Flag Rule' :
                            patient.decisionSource === 'SAFETY_VALIDATOR_L3_ESCALATION' ? 'Safety Guard Escalation' :
                            patient.decisionSource === 'DOCTOR_MANUAL_OVERRIDE' ? 'Physician Override' :
                            'Clinical Priority Assessment'
                          }
                        </span>

                        {patient.decisionSource === 'HARDCODED_RULE_L1' && (
                          <span className="text-[10px] text-red-700 font-bold">
                            (Mandatory Emergency Protocol)
                          </span>
                        )}

                        {patient.doctorOverride?.overridden && (
                          <span className="text-[10px] text-blue-700 font-medium">
                            Adjusted by {patient.doctorOverride.doctorName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                </div>

                {/* Card Action Footer */}
                <div className="px-5 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Intake Timestamp: {new Date(patient.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-medium">Status:</span>
                    <select
                      value={patient.status}
                      onChange={(e) => handleUpdateStatus(patient.sessionId, e.target.value as any)}
                      className="text-xs font-bold py-1 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-hidden"
                    >
                      <option value="QUEUED">Queued</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="SEEN">Seen / Discharged</option>
                      <option value="ESCALATED_HOSPITAL">Escalated to Hospital</option>
                    </select>
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Doctor Override Modal */}
      {selectedPatientForOverride && (
        <DoctorOverrideModal
          patient={selectedPatientForOverride}
          isOpen={Boolean(selectedPatientForOverride)}
          onClose={() => setSelectedPatientForOverride(null)}
          onOverrideSuccess={handleOverrideSuccess}
        />
      )}

      {/* Delete Patient Confirmation Modal */}
      {selectedPatientForDelete && (
        <DeletePatientModal
          patient={selectedPatientForDelete}
          isOpen={Boolean(selectedPatientForDelete)}
          onClose={() => setSelectedPatientForDelete(null)}
          onDeleteSuccess={handleDeleteSuccess}
        />
      )}

      {/* Benchmark Drawer */}
      <ScenarioBenchmarkDrawer
        isOpen={isBenchmarkDrawerOpen}
        onClose={() => setIsBenchmarkDrawerOpen(false)}
        onInjectToQueue={handleInjectBenchmarkCase}
      />

    </div>
  );
}
