'use client';

import React, { useState } from 'react';
import { TriageResult } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';
import { removeFromPersistedQueue } from '@/lib/queueStore';
import { AlertTriangle, Trash2, X, ShieldAlert } from 'lucide-react';

interface DeletePatientModalProps {
  patient: TriageResult | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleteSuccess: (deletedPatientId: string) => void;
}

export default function DeletePatientModal({
  patient,
  isOpen,
  onClose,
  onDeleteSuccess,
}: DeletePatientModalProps) {
  const supabase = createClient();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!isOpen || !patient) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);

    const targetSessionId = patient.sessionId;
    const targetPatientId = patient.patientId || patient.patient.id;

    try {
      // 1. Delete from Supabase via API route
      const res = await fetch('/api/queue', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queueEntryId: targetSessionId,
          anonymousPatientId: targetPatientId,
          sessionId: targetSessionId,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // If API route failed, attempt direct client deletion as fallback
        const { error: directErr } = await supabase
          .from('queue_entries')
          .delete()
          .or(`id.eq.${targetSessionId},anonymous_patient_id.eq.${targetPatientId}`);

        if (directErr && !data.error) {
          throw new Error(directErr.message || 'Failed to delete record from database.');
        }
      }

      // 2. Remove from local persisted queue store
      removeFromPersistedQueue(targetSessionId);
      if (targetPatientId) {
        removeFromPersistedQueue(targetPatientId);
      }

      // 3. Notify parent dashboard to immediately update state & counts
      onDeleteSuccess(targetSessionId);
      onClose();
    } catch (err: any) {
      console.error('Delete patient error:', err);
      setDeleteError(err.message || 'An unexpected error occurred while deleting the patient.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="fixed inset-0"
        onClick={() => !isDeleting && onClose()}
      />

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-10 animate-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Delete Patient Case
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Permanent clinical record removal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 py-5 space-y-4">
          
          {/* Main confirmation prompt */}
          <div className="p-3.5 bg-red-50/80 border border-red-200 rounded-xl flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs text-red-900">
              <p className="font-bold">Delete this patient case? This action cannot be undone.</p>
              <p className="text-[11px] text-red-700 mt-0.5">
                The triage record, clinical summary, and attending notes for this case will be permanently deleted.
              </p>
            </div>
          </div>

          {/* Selected patient summary card */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                {patient.tokenNumber}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                patient.priority === 'EMERGENCY' ? 'bg-red-100 text-red-900 border-red-200' :
                patient.priority === 'SAME_DAY' ? 'bg-orange-100 text-orange-900 border-orange-200' :
                'bg-emerald-100 text-emerald-900 border-emerald-200'
              }`}>
                {patient.priority}
              </span>
            </div>

            <div className="text-slate-700">
              <span className="font-semibold text-slate-900">{patient.patient.name}</span>
              <span className="text-slate-500 ml-1.5 font-mono">({patient.patientId || patient.sessionId})</span>
            </div>

            <div className="text-slate-600 line-clamp-2">
              <span className="font-medium text-slate-500">Complaint: </span>
              {patient.summary.line1ChiefComplaint}
            </div>
          </div>

          {/* Error Message */}
          {deleteError && (
            <div className="p-3 bg-red-100 border border-red-300 rounded-xl text-xs text-red-900 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Deletion Failed</p>
                <p className="text-[11px] mt-0.5">{deleteError}</p>
              </div>
            </div>
          )}

        </div>

        {/* Modal Actions */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl shadow-2xs transition-colors disabled:opacity-50"
            id="cancel-delete-patient-btn"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-xl shadow-xs flex items-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            id="confirm-delete-patient-btn"
          >
            {isDeleting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
