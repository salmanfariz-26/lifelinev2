'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { generateAnonymousPatientId, generateQueueId } from '@/lib/supabase/auth';
import { 
  Users, UserPlus, Clock, AlertTriangle, CheckCircle2, 
  Activity, ArrowRight, ShieldCheck, RefreshCw, Filter, Search, Stethoscope
} from 'lucide-react';

interface FrontDeskQueueItem {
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

export default function FrontDeskDashboardPage() {
  const router = useRouter();
  const supabase = createClient();
  const [queue, setQueue] = useState<FrontDeskQueueItem[]>([]);
  const [staffName, setStaffName] = useState('Front Desk Staff');
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch front desk profile & queue
  const fetchQueueData = async () => {
    setIsLoading(true);
    try {
      // 1. Get user profile
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('name')
          .eq('id', user.id)
          .single();
        if (prof) setStaffName(prof.name);
      }

      // 2. Fetch queue using API endpoint with allowlist
      const res = await fetch('/api/queue');
      if (res.ok) {
        const data = await res.json();
        if (data.queue) {
          setQueue(data.queue);
        }
      }
    } catch (err) {
      console.error('Error fetching front desk data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueData();

    // Setup Supabase Realtime for instant queue updates
    const channel = supabase
      .channel('frontdesk_queue_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_entries' }, () => {
        fetchQueueData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleStartNewIntake = () => {
    const anonymousId = generateAnonymousPatientId();
    const qId = generateQueueId();
    // Navigate to patient intake with anonymous ID and queue ID in query params
    router.push(`/patient?anonymousId=${anonymousId}&queueId=${qId}`);
  };

  // Metrics computation from real queue data
  const totalWaiting = queue.filter(q => q.status === 'QUEUED' || q.status === 'IN_TRIAGE').length;
  const criticalCount = queue.filter(q => q.priority === 'EMERGENCY' && q.status !== 'COMPLETED' && q.status !== 'SEEN').length;
  const sameDayCount = queue.filter(q => q.priority === 'SAME_DAY' && q.status !== 'COMPLETED' && q.status !== 'SEEN').length;
  const routineCount = queue.filter(q => q.priority === 'ROUTINE' && q.status !== 'COMPLETED' && q.status !== 'SEEN').length;
  const completedToday = queue.filter(q => q.status === 'SEEN' || q.status === 'COMPLETED' || q.status === 'ESCALATED_HOSPITAL').length;

  const filteredQueue = queue.filter(item => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.anonymous_patient_id.toLowerCase().includes(q) ||
      item.queue_id.toLowerCase().includes(q) ||
      (item.recommended_specialty && item.recommended_specialty.toLowerCase().includes(q)) ||
      (item.chief_complaint && item.chief_complaint.toLowerCase().includes(q))
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Welcome & Action Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Front Desk Operations Center
            </h1>
            <span className="bg-cyan-50 text-cyan-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-cyan-200 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
              Live Queue
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Logged in as <span className="font-semibold text-slate-700">{staffName}</span> • Patient Privacy & Anonymized Triage Management
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            onClick={fetchQueueData}
            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
            title="Refresh Queue"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleStartNewIntake}
            className="flex-1 md:flex-none px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all"
            id="start-new-patient-btn"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Patient Intake</span>
          </button>
        </div>
      </div>

      {/* Operational Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        
        {/* Total Waiting */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Currently Waiting</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalWaiting}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">In triage or waiting queue</div>
        </div>

        {/* Critical Emergency */}
        <div className="bg-red-50/70 p-4 rounded-xl border border-red-200 shadow-2xs">
          <div className="text-[11px] font-bold text-red-700 uppercase tracking-wider flex items-center gap-1">
            <span>⚠ Critical (Red)</span>
          </div>
          <div className="text-2xl font-black text-red-900 mt-1">{criticalCount}</div>
          <div className="text-[10px] text-red-600 font-medium mt-0.5">Immediate care priority</div>
        </div>

        {/* Same-Day Urgent */}
        <div className="bg-orange-50/70 p-4 rounded-xl border border-orange-200 shadow-2xs">
          <div className="text-[11px] font-bold text-orange-700 uppercase tracking-wider flex items-center gap-1">
            <span>⏱ Urgent (Amber)</span>
          </div>
          <div className="text-2xl font-black text-orange-900 mt-1">{sameDayCount}</div>
          <div className="text-[10px] text-orange-600 font-medium mt-0.5">Same-day evaluation</div>
        </div>

        {/* Routine Safe */}
        <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-2xs">
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
            <span>✓ Routine (Green)</span>
          </div>
          <div className="text-2xl font-black text-emerald-900 mt-1">{routineCount}</div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5">Standard consultation</div>
        </div>

        {/* Completed Today */}
        <div className="bg-blue-50/70 p-4 rounded-xl border border-blue-200 shadow-2xs">
          <div className="text-[11px] font-bold text-blue-800 uppercase tracking-wider flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Processed</span>
          </div>
          <div className="text-2xl font-black text-blue-900 mt-1">{completedToday}</div>
          <div className="text-[10px] text-blue-700 font-medium mt-0.5">Consulted / transferred</div>
        </div>

      </div>

      {/* Privacy Notice Banner */}
      <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-900 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            <strong>Privacy Protection Active:</strong> Only anonymous identifiers (e.g. PAT-XXXXX), queue numbers, and triage operational fields are displayed. Private clinical notes remain strictly restricted to attending physicians.
          </span>
        </div>
        <Link
          href="/frontdesk/queue"
          className="font-bold text-blue-700 hover:text-blue-800 underline shrink-0 ml-2"
        >
          View Full Queue →
        </Link>
      </div>

      {/* Live Patient Queue Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Active Patient Queue</h2>
            <p className="text-xs text-slate-500">Sorted by clinical priority, then arrival time</p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, Token, Specialty..."
              className="w-full text-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Table / Cards */}
        {filteredQueue.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold">No patients currently in queue.</p>
            <p className="text-xs text-slate-400 mt-1">Click "New Patient Intake" above to admit and triage a patient.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Queue ID / Patient</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Chief Symptom / Complaint</th>
                  <th className="py-3 px-4">Recommended Specialty</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Arrived</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQueue.slice(0, 10).map((pt) => {
                  const isEmergency = pt.priority === 'EMERGENCY';
                  const isSameDay = pt.priority === 'SAME_DAY';

                  return (
                    <tr key={pt.queue_entry_id || pt.anonymous_patient_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">{pt.queue_id || 'Q-—'}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{pt.anonymous_patient_id}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                          isEmergency
                            ? 'bg-red-100 text-red-900 border-red-200'
                            : isSameDay
                            ? 'bg-orange-100 text-orange-900 border-orange-200'
                            : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                        }`}>
                          {isEmergency ? '⚠ EMERGENCY' : isSameDay ? '⏱ SAME-DAY' : '✓ ROUTINE'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 line-clamp-1">
                          {pt.chief_complaint || 'General Clinical Review'}
                        </div>
                        {pt.red_flags_detected && pt.red_flags_detected.length > 0 && pt.red_flags_detected[0] !== 'None detected' && (
                          <div className="text-[10px] text-red-600 font-medium">
                            Warning: {pt.red_flags_detected[0]}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                          <span>{pt.specialty_name || pt.recommended_specialty || 'General Medicine'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          {pt.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                        {pt.arrived_at ? new Date(pt.arrived_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
