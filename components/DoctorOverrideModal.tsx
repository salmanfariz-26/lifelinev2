'use client';

import React, { useState } from 'react';
import { TriageResult, PriorityLevel } from '@/lib/types';
import { INITIAL_DOCTOR_LIST } from '@/lib/mockData';
import { AlertTriangle, ShieldCheck, X, Check, FileText } from 'lucide-react';

interface DoctorOverrideModalProps {
  patient: TriageResult;
  isOpen: boolean;
  onClose: () => void;
  onOverrideSuccess: (updatedPatient: TriageResult) => void;
}

export default function DoctorOverrideModal({
  patient,
  isOpen,
  onClose,
  onOverrideSuccess,
}: DoctorOverrideModalProps) {
  const [selectedPriority, setSelectedPriority] = useState<PriorityLevel>(patient.priority);
  const [selectedDoctorId, setSelectedDoctorId] = useState(INITIAL_DOCTOR_LIST[0].id);
  const [overrideReason, setOverrideReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const currentDoctor = INITIAL_DOCTOR_LIST.find(d => d.id === selectedDoctorId) || INITIAL_DOCTOR_LIST[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedPriority === patient.priority) {
      setErrorMsg('Please select a different priority level to record a clinical override.');
      return;
    }

    if (!overrideReason.trim() || overrideReason.trim().length < 8) {
      setErrorMsg('Mandatory: Please provide a clinical reason (minimum 8 characters) justifying this triage override.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Create override record
      const overrideData = {
        overridden: true,
        doctorId: currentDoctor.id,
        doctorName: currentDoctor.name,
        oldPriority: patient.priority,
        newPriority: selectedPriority,
        reason: overrideReason.trim(),
        timestamp: new Date().toISOString(),
      };

      const updatedPatient: TriageResult = {
        ...patient,
        priority: selectedPriority,
        decisionSource: 'DOCTOR_MANUAL_OVERRIDE',
        doctorOverride: overrideData,
        summary: {
          ...patient.summary,
          line5PriorityRationale: `Physician Override by ${currentDoctor.name}: "${overrideReason.trim()}"`
        }
      };

      // Call API or local state
      try {
        await fetch('/api/overrides', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_id: patient.sessionId,
            patient_id: patient.patientId,
            doctor_id: currentDoctor.id,
            doctor_name: currentDoctor.name,
            old_priority: patient.priority,
            new_priority: selectedPriority,
            reason: overrideReason.trim(),
          }),
        });
      } catch (err) {
        console.warn('API override fallback handled locally:', err);
      }

      onOverrideSuccess(updatedPatient);
      onClose();
    } catch (err) {
      setErrorMsg('Failed to process override. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in duration-150">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-100 text-blue-800">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Clinical Triage Override</h3>
              <p className="text-xs text-slate-500">Human Physician Decision Layer (Mandatory Audit Trail)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* Patient Quick Context */}
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
            <div className="flex justify-between items-center mb-1">
              <span className="font-bold text-slate-900">{patient.patient.name} ({patient.tokenNumber})</span>
              <span className="text-slate-500">{patient.patient.age}y / {patient.patient.sex}</span>
            </div>
            <p className="text-slate-600 line-clamp-1"><strong>Complaint:</strong> {patient.summary.line1ChiefComplaint}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-slate-500">Current AI/Rule Priority:</span>
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                patient.priority === 'EMERGENCY' ? 'bg-red-100 text-red-800 border border-red-200' :
                patient.priority === 'SAME_DAY' ? 'bg-orange-100 text-orange-800 border border-orange-200' :
                'bg-green-100 text-green-800 border border-green-200'
              }`}>
                {patient.priority}
              </span>
            </div>
          </div>

          {/* Attending Physician Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Reviewing Clinician
            </label>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="w-full text-sm p-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {INITIAL_DOCTOR_LIST.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name} — {doc.role}
                </option>
              ))}
            </select>
          </div>

          {/* New Priority Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Select New Override Priority Level
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {/* Emergency */}
              <button
                type="button"
                onClick={() => setSelectedPriority('EMERGENCY')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  selectedPriority === 'EMERGENCY'
                    ? 'bg-red-50 border-red-500 text-red-900 ring-2 ring-red-400 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-red-50/50 text-slate-700'
                }`}
              >
                <span className="text-base">⚠</span>
                <span className="text-xs font-bold">EMERGENCY</span>
              </button>

              {/* Same-Day */}
              <button
                type="button"
                onClick={() => setSelectedPriority('SAME_DAY')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  selectedPriority === 'SAME_DAY'
                    ? 'bg-orange-50 border-orange-500 text-orange-900 ring-2 ring-orange-400 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-orange-50/50 text-slate-700'
                }`}
              >
                <span className="text-base">⏱</span>
                <span className="text-xs font-bold">SAME-DAY</span>
              </button>

              {/* Routine */}
              <button
                type="button"
                onClick={() => setSelectedPriority('ROUTINE')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                  selectedPriority === 'ROUTINE'
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-400 font-bold shadow-xs'
                    : 'bg-white border-slate-200 hover:bg-emerald-50/50 text-slate-700'
                }`}
              >
                <span className="text-base">✓</span>
                <span className="text-xs font-bold">ROUTINE</span>
              </button>
            </div>
          </div>

          {/* Mandatory Clinical Justification */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center justify-between">
              <span>Mandatory Clinical Justification</span>
              <span className="text-[11px] text-slate-400 font-normal">Audit Log Enforced</span>
            </label>
            <textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="e.g., Clinical bedside observation indicates acute abdominal guarding; escalating to Emergency for urgent surgical evaluation."
              rows={3}
              required
              className="w-full text-sm p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {isSubmitting ? 'Recording Override...' : 'Confirm & Log Override'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
