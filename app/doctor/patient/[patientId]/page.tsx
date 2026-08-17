'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { TriageResult, PriorityLevel } from '@/lib/types';
import { getPersistedQueue } from '@/lib/queueStore';
import { generateInitialPatients } from '@/lib/mockData';
import DoctorOverrideModal from '@/components/DoctorOverrideModal';
import DeletePatientModal from '@/components/DeletePatientModal';
import { 
  ArrowLeft, Stethoscope, Clock, ShieldAlert, ShieldCheck, 
  Activity, AlertTriangle, UserCheck, CheckCircle2, FileText, 
  Save, Volume2, Square, Trash2
} from 'lucide-react';
import { AudioSynthesisService } from '@/lib/audioSynthesis';

export default function DoctorPatientDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const patientId = params?.patientId as string;

  const [patient, setPatient] = useState<TriageResult | null>(null);
  const [doctorNotes, setDoctorNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState<string[]>([]);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [selectedForOverride, setSelectedForOverride] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadPatientDetail() {
      setIsLoading(true);
      try {
        // Try finding patient in persistent queue first
        const persisted = getPersistedQueue();
        let found = persisted.find(p => p.patientId === patientId || p.sessionId === patientId);

        if (!found) {
          // Fallback to mock scenarios
          const demoPatients = await generateInitialPatients();
          found = demoPatients.find(p => p.patientId === patientId || p.sessionId === patientId);
        }

        if (found) {
          setPatient(found);
        }

        // Fetch private doctor notes for this patient from Supabase (doctor-only RLS)
        const { data: notesData } = await supabase
          .from('doctor_notes')
          .select('note, created_at')
          .eq('anonymous_patient_id', patientId)
          .order('created_at', { ascending: false });

        if (notesData) {
          setSavedNotes(notesData.map(n => n.note));
        }

      } catch (err) {
        console.error('Error loading patient detail:', err);
      } finally {
        setIsLoading(false);
      }
    }

    if (patientId) {
      loadPatientDetail();
    }
  }, [patientId]);

  const handleSaveNote = async () => {
    if (!doctorNotes.trim()) return;
    setIsSavingNote(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('doctor_notes').insert({
          anonymous_patient_id: patientId,
          doctor_id: user.id,
          note: doctorNotes.trim()
        });
      }
      setSavedNotes(prev => [doctorNotes.trim(), ...prev]);
      setDoctorNotes('');
    } catch (err) {
      console.error('Error saving private doctor note:', err);
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleToggleAudio = () => {
    if (!patient) return;
    if (isPlayingAudio) {
      AudioSynthesisService.stop();
      setIsPlayingAudio(false);
    } else {
      setIsPlayingAudio(true);
      AudioSynthesisService.playCaseBriefing(
        patient,
        () => setIsPlayingAudio(false),
        () => setIsPlayingAudio(false)
      );
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-slate-500">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-xs font-semibold">Loading clinical chart...</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="text-lg font-bold text-slate-900">Patient Chart Not Found</h1>
        <p className="text-xs text-slate-500">The requested patient ID is not currently registered in the clinical queue.</p>
        <Link
          href="/doctor/dashboard"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Doctor Queue</span>
        </Link>
      </div>
    );
  }

  const isEmergency = patient.priority === 'EMERGENCY';
  const isSameDay = patient.priority === 'SAME_DAY';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Back Link & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <Link
          href="/doctor/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-700 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Triage Queue</span>
        </Link>

        <div className="flex items-center gap-2">
          {/* 30s Audio Brief */}
          <button
            onClick={handleToggleAudio}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs border transition-all ${
              isPlayingAudio 
                ? 'bg-slate-900 text-cyan-300 border-slate-800' 
                : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
            }`}
          >
            {isPlayingAudio ? (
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

          {/* Doctor Override Button */}
          <button
            onClick={() => setSelectedForOverride(true)}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5"
          >
            <UserCheck className="w-4 h-4" />
            <span>Doctor Override</span>
          </button>

          {/* Delete Patient Button */}
          <button
            onClick={() => setSelectedForDelete(true)}
            className="px-3 py-1.5 bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-xl text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-colors"
            title="Delete Patient Case"
            id="doctor-detail-delete-btn"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-red-600" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Patient Header Banner */}
      <div className={`p-6 rounded-2xl border shadow-card ${
        isEmergency ? 'bg-red-50/70 border-red-200' :
        isSameDay ? 'bg-orange-50/70 border-orange-200' : 'bg-emerald-50/70 border-emerald-200'
      }`}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className={`px-3 py-1.5 rounded-xl font-mono font-black text-sm text-white ${
              isEmergency ? 'bg-red-800' : isSameDay ? 'bg-orange-800' : 'bg-emerald-800'
            }`}>
              {patient.tokenNumber}
            </span>
            <div>
              <h1 className="text-xl font-black text-slate-900">{patient.patient.name}</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Anonymous ID: <span className="font-mono font-semibold">{patient.patientId}</span> • {patient.patient.age} yrs • {patient.patient.sex} • Language: {patient.patient.language.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border shadow-2xs ${
              isEmergency ? 'bg-red-100 text-red-900 border-red-300' :
              isSameDay ? 'bg-orange-100 text-orange-900 border-orange-300' :
              'bg-emerald-100 text-emerald-900 border-emerald-300'
            }`}>
              {isEmergency ? '⚠ EMERGENCY PRIORITY' : isSameDay ? '⏱ SAME-DAY EVALUATION' : '✓ ROUTINE PRIORITY'}
            </span>
          </div>
        </div>
      </div>

      {/* Clinical 5-Line Structured Summary */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            Standardized Clinical Triage Summary
          </h2>
          <span className="text-[11px] font-bold text-slate-500">
            Source: {patient.decisionSource}
          </span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-start gap-3">
            <span className="font-bold text-slate-500 w-44 shrink-0 uppercase tracking-wide">1. Chief Complaint:</span>
            <span className="font-bold text-slate-900 text-sm">{patient.summary.line1ChiefComplaint}</span>
          </div>

          <div className="flex items-start gap-3">
            <span className="font-bold text-slate-500 w-44 shrink-0 uppercase tracking-wide">2. Duration & Vitals:</span>
            <span className="font-mono bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 text-slate-800">
              {patient.summary.line2DurationAndVitals}
            </span>
          </div>

          <div className="flex items-start gap-3">
            <span className="font-bold text-slate-500 w-44 shrink-0 uppercase tracking-wide">3. Red Flags Detected:</span>
            <div className="flex flex-wrap gap-1.5">
              {patient.summary.line3RedFlags.map((flag, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                    flag.includes('RF_') || flag.includes('Pediatric') || flag.includes('INJECTION')
                      ? 'bg-red-100 text-red-900 border border-red-200'
                      : flag === 'None detected' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-900 border border-amber-200'
                  }`}
                >
                  {flag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="font-bold text-slate-500 w-44 shrink-0 uppercase tracking-wide">4. Relevant Medical History:</span>
            <span className="text-slate-700 font-medium">{patient.summary.line4RelevantHistory.join(', ')}</span>
          </div>

          <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
            <span className="font-bold text-slate-500 w-44 shrink-0 uppercase tracking-wide">5. Priority Rationale:</span>
            <span className="text-slate-900 font-semibold italic">"{patient.summary.line5PriorityRationale}"</span>
          </div>
        </div>

        {/* AI Decision Support Disclaimer */}
        <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-[11px] text-blue-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span><strong>Decision-support information — clinical judgment required.</strong> This summary organizes triage urgency; attending physician retains complete authority.</span>
        </div>
      </div>

      {/* Private Attending Physician Notes (Doctor-Only RLS) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-600" />
            <h2 className="text-sm font-bold text-slate-900">Private Clinical Notes (Attending Doctor Only)</h2>
          </div>
          <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-md border border-slate-200">
            Confidential / RLS Protected
          </span>
        </div>

        <div className="space-y-3">
          <textarea
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            rows={3}
            placeholder="Add confidential clinical observations, examination findings, or follow-up plan..."
            className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
          />

          <div className="flex justify-end">
            <button
              onClick={handleSaveNote}
              disabled={isSavingNote || !doctorNotes.trim()}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
            >
              <Save className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isSavingNote ? 'Saving...' : 'Save Private Note'}</span>
            </button>
          </div>

          {/* Saved notes list */}
          {savedNotes.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Recorded Notes:</h3>
              {savedNotes.map((note, i) => (
                <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800">
                  {note}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Doctor Override Modal */}
      {selectedForOverride && (
        <DoctorOverrideModal
          patient={patient}
          isOpen={selectedForOverride}
          onClose={() => setSelectedForOverride(false)}
          onOverrideSuccess={(updated) => {
            setPatient(updated);
            setSelectedForOverride(false);
          }}
        />
      )}

      {/* Delete Patient Confirmation Modal */}
      {selectedForDelete && (
        <DeletePatientModal
          patient={patient}
          isOpen={selectedForDelete}
          onClose={() => setSelectedForDelete(false)}
          onDeleteSuccess={() => {
            setSelectedForDelete(false);
            router.push('/doctor/dashboard');
          }}
        />
      )}

    </div>
  );
}
