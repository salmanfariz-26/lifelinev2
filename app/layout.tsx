import type { Metadata } from 'next';
import './globals.css';
import Link from 'next/link';
import { Activity, ShieldCheck, HeartPulse, UserCheck, Stethoscope } from 'lucide-react';

export const metadata: Metadata = {
  title: 'LifeLine — Safe AI Triage for Overloaded Clinics (PS-S02)',
  description: 'Clinical-grade hybrid AI triage system ensuring patient safety via hardcoded red-flags and zero-diagnosis governance.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        
        {/* Top Architectural Mandate Banner */}
        <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4 font-medium tracking-wide flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-slate-400">ARCHITECTURAL MANDATE:</span>
            <span className="text-cyan-300 font-semibold uppercase tracking-wider">"AI assists. Rules protect. Doctors decide."</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-slate-400 text-[11px]">
            <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Layer 1 Hardcoded Protection</span>
            <span className="flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-blue-400" /> Layer 2 AI Urgency</span>
            <span className="flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-amber-400" /> Layer 3 Clinician Overrides</span>
          </div>
        </div>

        {/* Global Navigation Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-2xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm group-hover:bg-blue-700 transition-colors">
                <HeartPulse className="w-6 h-6 animate-pulse-subtle" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-slate-900 tracking-tight">LifeLine</span>
                  <span className="bg-blue-50 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-200 uppercase">
                    PS-S02
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium leading-none">Safe AI Triage for Overloaded Clinics</p>
              </div>
            </Link>

            <nav className="flex items-center gap-2 sm:gap-4">
              <Link 
                href="/patient" 
                className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-blue-700 hover:bg-blue-50/70 rounded-lg transition-all border border-transparent hover:border-blue-100 flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-cyan-500"></span>
                Patient Intake (PWA)
              </Link>
              
              <Link 
                href="/doctor" 
                className="px-3.5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all shadow-sm flex items-center gap-1.5"
              >
                <Stethoscope className="w-4 h-4" />
                Doctor Queue
              </Link>
            </nav>
          </div>
        </header>

        {/* Main Application Content */}
        <main className="flex-1">
          {children}
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>LifeLine Clinical Triage System — Zero Diagnostic & Medication Governance Verified</span>
            <span className="font-medium text-slate-400">Strict Patient Input Isolation & Audit Log Enforced</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
