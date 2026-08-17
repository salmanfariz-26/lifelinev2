'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { generateAnonymousPatientId, generateQueueId } from '@/lib/supabase/auth';
import { 
  Users, UserPlus, Clock, AlertTriangle, CheckCircle2, 
  Filter, Search, RefreshCw, Stethoscope, ChevronRight, ShieldCheck
} from 'lucide-react';

interface QueueItem {
  queue_entry_id: string;
  anonymous_patient_id: string;
  queue_id: string;
  priority: 'EMERGENCY' | 'SAME_DAY' | 'ROUTINE';
  status: string;
  recommended_specialty: string;
  specialty_name?: string;
  arrived_at: string;
  chief_complaint?: string;
  duration?: string;
  severity_rating?: number;
  age?: number;
  sex?: string;
  language?: string;
  red_flags_detected?: string[];
  priority_rationale?: string;
  token_number?: string;
  uncertainty_flag?: boolean;
  assigned_doctor_name?: string;
}

export default function FrontDeskQueuePage() {
  const router = useRouter();
  const supabase = createClient();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterSpecialty, setFilterSpecialty] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchQueue = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/queue');
      if (res.ok) {
        const data = await res.json();
        if (data.queue) {
          setQueue(data.queue);
        }
      }
    } catch (err) {
      console.error('Failed to load queue:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();

    // Supabase Realtime
    const channel = supabase
      .channel('frontdesk_full_queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_entries' }, () => {
        fetchQueue();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleStartNewIntake = () => {
    const anonymousId = generateAnonymousPatientId();
    const qId = generateQueueId();
    router.push(`/patient?anonymousId=${anonymousId}&queueId=${qId}`);
  };

  const handleUpdateStatus = async (queueEntryId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('queue_entries')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', queueEntryId);

      if (!error) {
        setQueue(prev => prev.map(item => 
          item.queue_entry_id === queueEntryId ? { ...item, status: newStatus } : item
        ));
      }
    } catch (err) {
      console.error('Error updating queue status:', err);
    }
  };

  // Filter list
  const filteredQueue = queue.filter(item => {
    if (filterPriority !== 'ALL' && item.priority !== filterPriority) return false;
    if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
    if (filterSpecialty !== 'ALL' && item.recommended_specialty !== filterSpecialty) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = item.anonymous_patient_id.toLowerCase().includes(q);
      const matchQ = item.queue_id.toLowerCase().includes(q);
      const matchComp = (item.chief_complaint || '').toLowerCase().includes(q);
      const matchSpec = (item.recommended_specialty || '').toLowerCase().includes(q);
      return matchId || matchQ || matchComp || matchSpec;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-cyan-600 text-white flex items-center justify-center shadow-xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Patient Queue Management</h1>
            <p className="text-xs text-slate-500">Privacy-protected queue orchestration & clinical routing</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            onClick={fetchQueue}
            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleStartNewIntake}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Patient</span>
          </button>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          
          {/* Priority filter pills */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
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
                {pri === 'ALL' ? 'All Priority' : pri.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Specialty Dropdown */}
          <div className="flex items-center gap-2">
            <select
              value={filterSpecialty}
              onChange={(e) => setFilterSpecialty(e.target.value)}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white"
            >
              <option value="ALL">All Specialties</option>
              <option value="CARDIOLOGY">Cardiology</option>
              <option value="PULMONOLOGY">Pulmonology</option>
              <option value="NEUROLOGY">Neurology</option>
              <option value="GENERAL_MEDICINE">General Medicine</option>
              <option value="PEDIATRICS">Pediatrics</option>
              <option value="ORTHOPEDICS">Orthopedics</option>
              <option value="DERMATOLOGY">Dermatology</option>
              <option value="EMERGENCY_MEDICINE">Emergency Medicine</option>
            </select>

            {/* Status Dropdown */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="QUEUED">Queued</option>
              <option value="IN_TRIAGE">In Triage</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="SEEN">Seen</option>
              <option value="ESCALATED_HOSPITAL">Escalated</option>
            </select>

            {/* Search Input */}
            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
              />
            </div>
          </div>

        </div>
      </div>

      {/* Queue List Cards */}
      <div className="space-y-3">
        {filteredQueue.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
            <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold">No patients matching selected filters.</p>
          </div>
        ) : (
          filteredQueue.map((item) => {
            const isEmergency = item.priority === 'EMERGENCY';
            const isSameDay = item.priority === 'SAME_DAY';

            return (
              <div
                key={item.queue_entry_id || item.anonymous_patient_id}
                className={`bg-white rounded-2xl border transition-all shadow-card overflow-hidden ${
                  isEmergency ? 'border-red-300 ring-1 ring-red-200' :
                  isSameDay ? 'border-orange-200' : 'border-slate-200'
                }`}
              >
                <div className={`px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
                  isEmergency ? 'bg-red-50/70 border-red-200' :
                  isSameDay ? 'bg-orange-50/70 border-orange-200' :
                  'bg-emerald-50/70 border-emerald-200'
                }`}>
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-lg font-mono font-black text-xs ${
                      isEmergency ? 'bg-red-800 text-white' :
                      isSameDay ? 'bg-orange-800 text-white' : 'bg-emerald-800 text-white'
                    }`}>
                      {item.queue_id || 'Q-—'}
                    </span>
                    <div>
                      <span className="font-mono font-bold text-slate-900 text-sm">{item.anonymous_patient_id}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        {item.age ? `${item.age} yrs` : ''} {item.sex ? `• ${item.sex}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                      isEmergency ? 'bg-red-100 text-red-900 border-red-300' :
                      isSameDay ? 'bg-orange-100 text-orange-900 border-orange-300' :
                      'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}>
                      {isEmergency ? '⚠ EMERGENCY' : isSameDay ? '⏱ SAME-DAY' : '✓ ROUTINE'}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-slate-500 w-32 shrink-0 uppercase tracking-wide">
                      Chief Complaint:
                    </span>
                    <span className="font-semibold text-slate-900">
                      {item.chief_complaint || 'General Clinical Evaluation'}
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <span className="font-bold text-slate-500 w-32 shrink-0 uppercase tracking-wide">
                      Assigned Specialty:
                    </span>
                    <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                      {item.specialty_name || item.recommended_specialty || 'General Medicine'}
                    </span>
                  </div>

                  {item.priority_rationale && (
                    <div className="flex items-start gap-2 pt-1 border-t border-slate-100 text-slate-600">
                      <span className="font-bold text-slate-500 w-32 shrink-0 uppercase tracking-wide">
                        Rationale:
                      </span>
                      <span>"{item.priority_rationale}"</span>
                    </div>
                  )}
                </div>

                <div className="px-5 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Arrived: {item.arrived_at ? new Date(item.arrived_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-medium">Status:</span>
                    <select
                      value={item.status}
                      onChange={(e) => handleUpdateStatus(item.queue_entry_id, e.target.value)}
                      className="text-xs font-bold py-1 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-800"
                    >
                      <option value="QUEUED">Queued</option>
                      <option value="IN_TRIAGE">In Triage</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="SEEN">Seen</option>
                      <option value="ESCALATED_HOSPITAL">Escalated</option>
                    </select>
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
