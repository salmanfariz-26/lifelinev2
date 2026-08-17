'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  HeartPulse, ShieldCheck, Stethoscope, Activity, 
  Layers, Volume2, ShieldAlert, CheckCircle2, 
  Sparkles, ArrowRight, Lock, FileText, Play
} from 'lucide-react';
import ScenarioBenchmarkDrawer from '@/components/ScenarioBenchmarkDrawer';

export default function HomePage() {
  const [isBenchmarkDrawerOpen, setIsBenchmarkDrawerOpen] = useState(false);

  return (
    <div className="space-y-12 pb-16">
      
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200 pt-12 pb-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center space-y-5">
          
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
            PS-S02 Hackathon Solution • LifeLine Prototype
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            Safe AI Triage for Overloaded Clinics
          </h1>

          <div className="max-w-2xl mx-auto">
            <p className="text-base sm:text-lg text-slate-600 font-medium">
              A hybrid safety triage system that eliminates clinic bottlenecks while enforcing deterministic red-flag protection and physician supremacy.
            </p>
          </div>

          {/* Architectural Mandate Callout */}
          <div className="bg-slate-900 text-white py-3 px-6 rounded-2xl max-w-xl mx-auto shadow-elevated border border-slate-800 flex items-center justify-center gap-3">
            <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
            <span className="text-sm font-black tracking-wide text-cyan-300 uppercase">
              "AI assists. Rules protect. Doctors decide."
            </span>
          </div>

          {/* Primary Quick Launch Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 max-w-4xl mx-auto text-left">
            
            {/* Card 1: Patient PWA */}
            <Link 
              href="/patient"
              className="group p-6 rounded-2xl bg-gradient-to-br from-blue-50/70 to-cyan-50/40 border border-blue-200 hover:border-blue-400 hover:shadow-card transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs mb-3 group-hover:scale-105 transition-transform">
                  <Volume2 className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">1. Patient Voice Intake</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Bilingual (English / Tamil) low-literacy PWA with real-time waveform voice recording & speech confirmation.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 group-hover:translate-x-1 transition-transform">
                <span>Launch Intake PWA</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Card 2: Doctor Realtime Queue */}
            <Link 
              href="/doctor"
              className="group p-6 rounded-2xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-card transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs mb-3 group-hover:scale-105 transition-transform">
                  <Stethoscope className="w-6 h-6 text-cyan-400" />
                </div>
                <h2 className="text-base font-bold text-slate-900">2. Doctor Queue Dashboard</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Live realtime priority queue with 5-line structured summary, 30s synthetic audio briefing, and 1-tap override.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 group-hover:translate-x-1 transition-transform">
                <span>Open Doctor Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            {/* Card 3: 8-Scenario Benchmark Inspector */}
            <div 
              onClick={() => setIsBenchmarkDrawerOpen(true)}
              className="group p-6 rounded-2xl bg-slate-50 border border-slate-200 hover:border-blue-400 hover:shadow-card transition-all flex flex-col justify-between space-y-4 cursor-pointer"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-900 text-white flex items-center justify-center shadow-xs mb-3 group-hover:scale-105 transition-transform">
                  <Layers className="w-6 h-6 text-cyan-300" />
                </div>
                <h2 className="text-base font-bold text-slate-900">3. 8-Scenario Benchmark</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Interactive test drawer pre-configured with all 8 judging scenarios to verify Layer 1, 2, and 3 execution.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800 group-hover:translate-x-1 transition-transform">
                <span>Run 8 Test Cases</span>
                <Play className="w-3.5 h-3.5 fill-blue-800 text-blue-800" />
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* Hybrid Triage Architecture Deep-Dive */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Hybrid Triage Safety Architecture
          </h2>
          <p className="text-xs text-slate-500 max-w-xl mx-auto">
            Layered defense ensuring no acute emergency is ever downgraded by an AI model.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Layer 1 */}
          <div className="bg-white p-6 rounded-2xl border border-red-200 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-red-700 uppercase tracking-wider bg-red-50 px-2.5 py-1 rounded-md border border-red-200">
                Layer 1: Hardcoded Rules
              </span>
              <ShieldCheck className="w-5 h-5 text-red-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Deterministic Safety Shield</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Evaluates hardcoded red flags before LLM invocation:
            </p>
            <ul className="text-[11px] text-slate-700 space-y-1 font-mono">
              <li>• <strong className="text-red-800">RF_CARD_001:</strong> Chest pain / Silent MI</li>
              <li>• <strong className="text-red-800">RF_NEURO_001:</strong> Stroke / Slurred Speech</li>
              <li>• <strong className="text-red-800">RF_RESP_001:</strong> SpO2 &lt; 90% / Hypoxia</li>
              <li>• <strong className="text-red-800">RF_HEM_001:</strong> Uncontrolled Bleeding</li>
            </ul>
            <div className="text-[10px] text-red-700 bg-red-50/70 p-2 rounded-lg font-semibold">
              ai_downgrade_allowed: FALSE (LLM Bypassed)
            </div>
          </div>

          {/* Layer 2 */}
          <div className="bg-white p-6 rounded-2xl border border-blue-200 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-blue-700 uppercase tracking-wider bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                Layer 2: LLM Classifier
              </span>
              <Sparkles className="w-5 h-5 text-blue-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Structured JSON Classifier</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Runs ONLY if Layer 1 passes. Generates structured triage candidates:
            </p>
            <ul className="text-[11px] text-slate-700 space-y-1">
              <li>• <strong>EMERGENCY:</strong> High-risk pediatric cases</li>
              <li>• <strong>SAME_DAY:</strong> Infections, diabetic ulcers</li>
              <li>• <strong>ROUTINE:</strong> Mild cold, chronic refills</li>
              <li>• <strong>RATIONALE:</strong> Max 20-word plain reason</li>
            </ul>
            <div className="text-[10px] text-blue-700 bg-blue-50/70 p-2 rounded-lg font-semibold">
              Zero-Diagnosis & Zero-Medication Guaranteed
            </div>
          </div>

          {/* Layer 3 */}
          <div className="bg-white p-6 rounded-2xl border border-amber-200 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                Layer 3: Safety Guard
              </span>
              <ShieldAlert className="w-5 h-5 text-amber-600" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Adversarial & Uncertainty Guard</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Quarantines untrusted patient input and handles edge cases:
            </p>
            <ul className="text-[11px] text-slate-700 space-y-1">
              <li>• <strong>Prompt Injection:</strong> Blocks attacks & escalates</li>
              <li>• <strong>AI Uncertainty:</strong> Auto-escalates to Same-Day</li>
              <li>• <strong>Output Scrubbing:</strong> Strips diagnosis keywords</li>
              <li>• <strong>Audit Trail:</strong> Logs all events to PostgreSQL</li>
            </ul>
            <div className="text-[10px] text-amber-800 bg-amber-50/70 p-2 rounded-lg font-semibold">
              Mandatory Human Clinician Review
            </div>
          </div>

        </div>
      </section>

      {/* Mandatory Constraints Checklist */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-elevated border border-slate-800">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-cyan-400" />
            LifeLine Mandatory Safety Mandate Compliance
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
              <span className="font-bold text-cyan-300 block mb-1">1. ZERO Diagnostic Outputs</span>
              <p className="text-slate-300">The system strictly forbids diagnostic naming ("You have pneumonia" is scrubbed & banned).</p>
            </div>

            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
              <span className="font-bold text-cyan-300 block mb-1">2. ZERO Medication Suggestions</span>
              <p className="text-slate-300">No prescriptions, drug dosages, or pharmacy recommendations are ever generated.</p>
            </div>

            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
              <span className="font-bold text-cyan-300 block mb-1">3. Strict Input Isolation</span>
              <p className="text-slate-300">Untrusted patient text/voice input is sandboxed and checked for jailbreak prompt injection.</p>
            </div>

            <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
              <span className="font-bold text-cyan-300 block mb-1">4. 5-Line Structured Summary</span>
              <p className="text-slate-300">Every decision produces Chief Complaint, Duration/Vitals, Red Flags, History, and Plain Rationale.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Benchmark Drawer */}
      <ScenarioBenchmarkDrawer
        isOpen={isBenchmarkDrawerOpen}
        onClose={() => setIsBenchmarkDrawerOpen(false)}
      />

    </div>
  );
}
