import type { Metadata } from 'next';
import './globals.css';
import { ShieldCheck, Activity, UserCheck } from 'lucide-react';
import AuthNav from '@/components/AuthNav';

export const metadata: Metadata = {
  title: 'LifeLine — Clinical Triage & Patient Priority Platform',
  description: 'A clinical triage and patient prioritization platform helping healthcare teams deliver timely, safe care with physician oversight.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">

        {/* Top Clinical Principle Banner — hidden on login page via CSS trick */}
        <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4 font-medium tracking-wide flex items-center justify-between border-b border-slate-800 login-hide">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-slate-400">CLINICAL PRACTICE STANDARD:</span>
            <span className="text-cyan-300 font-semibold uppercase tracking-wider">"AI assists. Safety rules protect. Doctors decide."</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-slate-400 text-[11px]">
            <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Red-Flag Safety Screening</span>
            <span className="flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-blue-400" /> Clinical Priority Triage</span>
            <span className="flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-amber-400" /> Physician Oversight</span>
          </div>
        </div>

        {/* Authenticated Navigation — hidden on login page */}
        <div className="login-hide">
          <AuthNav />
        </div>

        {/* Main Application Content */}
        <main className="flex-1">
          {children}
        </main>

        {/* Footer — hidden on login page */}
        <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500 login-hide">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>LifeLine Clinical Triage Platform — Patient Priority & Intake Support System</span>
            <span className="font-medium text-slate-400">All triage priority assessments require attending physician review</span>
          </div>
        </footer>

      </body>
    </html>
  );
}
