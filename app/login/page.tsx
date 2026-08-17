'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { getDashboardRoute, UserRole } from '@/lib/supabase/auth';
import { LifelineLogoWhite, LifelineLogoIcon } from '@/components/LifelineLogo';
import {
  Stethoscope, User, Mail, Lock, Eye, EyeOff,
  AlertCircle, ShieldCheck, Activity, UserCheck, ArrowRight,
  HeartPulse
} from 'lucide-react';

type RoleTab = 'doctor' | 'front_desk';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [roleTab, setRoleTab] = useState<RoleTab>('doctor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  const wasRedirected = searchParams.get('redirected') === 'true';

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const isPlaceholder = !process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder.supabase.co');
      if (isPlaceholder) {
        setError('Supabase connection not configured. Please add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env.local file.');
        setIsLoading(false);
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        if (signInError.message.includes('Invalid login credentials')) {
          setError('Incorrect email or password. Please check your credentials.');
        } else if (signInError.message.includes('Email not confirmed')) {
          setError('Please confirm your email address before signing in.');
        } else if (signInError.message.includes('Failed to fetch')) {
          setError('Unable to reach Supabase authentication server. Please check your network connection and verify your NEXT_PUBLIC_SUPABASE_URL.');
        } else {
          setError(signInError.message);
        }
        setIsLoading(false);
        return;
      }

      if (!data.user) {
        setError('Authentication failed. Please try again.');
        setIsLoading(false);
        return;
      }

      // Fetch the user's actual role from the profiles table.
      // The role selector on the login page is UX-only; the DB is authoritative.
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        await supabase.auth.signOut();
        const detailMsg = profileError.message || profileError.details || profileError.hint || JSON.stringify(profileError);
        setError(`Database Error: ${detailMsg} (Code: ${profileError.code || 'UNKNOWN'})`);
        setIsLoading(false);
        return;
      }

      if (!profile) {
        await supabase.auth.signOut();
        setError(`Your account profile (UID: ${data.user.id}) could not be found in the database. Please run the SQL migration to create your profile record.`);
        setIsLoading(false);
        return;
      }

      if (profile.status && profile.status !== 'active') {
        await supabase.auth.signOut();
        setError('Your account is inactive. Please contact your system administrator.');
        setIsLoading(false);
        return;
      }

      // ROLE MISMATCH CHECK:
      // The UI role tab is purely cosmetic. Authorization is determined by the DB.
      // Map the UI tab value to the corresponding DB role value for comparison.
      const isDoctorMatch = roleTab === 'doctor' && profile.role === 'doctor';
      const isFrontDeskMatch = roleTab === 'front_desk' && (profile.role === 'front_desk' || profile.role === 'frontdesk');

      if (!isDoctorMatch && !isFrontDeskMatch) {
        // Sign out to prevent session from being established under wrong assumption
        await supabase.auth.signOut();
        const expectedLabel = profile.role === 'doctor' ? 'Doctor' : 'Front Desk';
        setError(
          `This account is registered as "${expectedLabel}". Please select the "${expectedLabel}" tab and try again.`
        );
        setIsLoading(false);
        return;
      }

      // Redirect to the correct dashboard based on actual DB role.
      // The login-page role selector does NOT determine authorization.
      const route = getDashboardRoute(profile.role as UserRole);
      router.push(route);

    } catch (err: any) {
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) {
        setError(error.message);
      } else {
        setForgotSent(true);
      }
    } catch {
      setError('Failed to send reset email. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] login-page-root">

      {/* LEFT PANEL — LifeLine branding + clinical illustration */}
      <div className="hidden lg:flex flex-col w-[52%] bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-600 relative overflow-hidden">

        {/* Subtle texture overlay */}
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, white 1px, transparent 1px),
                              radial-gradient(circle at 75% 75%, white 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }}
        />

        {/* ECG line decoration */}
        <div className="absolute inset-0 flex items-center opacity-10">
          <svg viewBox="0 0 800 100" className="w-full" fill="none">
            <path
              d="M0 50 L100 50 L130 50 L150 10 L180 90 L210 20 L230 70 L250 50 L800 50"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col h-full px-12 py-10">

          {/* Logo */}
          <LifelineLogoWhite size="md" />

          {/* Main copy */}
          <div className="flex-1 flex flex-col justify-center space-y-8 max-w-md">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 text-white/90 text-xs font-bold px-3 py-1.5 rounded-full">
                <span className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse" />
                Real-time Clinical Operations
              </div>
              <h1 className="text-4xl font-black text-white leading-tight tracking-tight">
                AI-assisted triage.<br />
                <span className="text-cyan-200">Doctors in control.</span>
              </h1>
              <p className="text-blue-100/80 text-base font-medium leading-relaxed">
                LifeLine helps healthcare teams identify urgency, route patients efficiently, and keep clinicians in command.
              </p>
            </div>

            {/* Clinical principle badges */}
            <div className="space-y-3">
              {[
                { icon: ShieldCheck, label: 'Critical red-flag screening on every intake', color: 'text-cyan-300' },
                { icon: Activity,    label: 'Real-time priority queue with AI triage support', color: 'text-blue-200' },
                { icon: UserCheck,   label: 'Physician authority on every clinical decision', color: 'text-white' },
              ].map(({ icon: Icon, label, color }) => (
                <div key={label} className="flex items-center gap-3 text-sm text-white/80">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Footer mandate */}
          <div className="relative z-10 border-t border-white/15 pt-5">
            <p className="text-white/50 text-xs font-medium tracking-wide uppercase">
              Clinical Practice Standard
            </p>
            <p className="text-cyan-200 text-sm font-bold mt-1">
              "AI assists. Safety rules protect. Doctors decide."
            </p>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL — Authentication card */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 lg:px-16">

        {/* Mobile logo */}
        <div className="lg:hidden mb-8 flex justify-center">
          <div className="flex items-center gap-2.5">
            <LifelineLogoIcon size={36} />
            <span className="text-xl font-bold text-slate-900">LifeLine</span>
          </div>
        </div>

        <div className="w-full max-w-md">

          {/* Redirected notice */}
          {wasRedirected && !error && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Please sign in to access that page.
            </div>
          )}

          {/* Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden">

            {/* Card Header */}
            <div className="px-8 pt-8 pb-6 border-b border-slate-100">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Welcome back</h2>
              <p className="text-slate-500 text-sm mt-1">Sign in to continue to your clinical workspace.</p>
            </div>

            {/* Role selector tabs */}
            <div className="px-8 pt-6">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                Sign in as
              </p>
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => { setRoleTab('doctor'); setError(null); }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    roleTab === 'doctor'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Stethoscope className={`w-4 h-4 ${roleTab === 'doctor' ? 'text-blue-600' : 'text-slate-400'}`} />
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={() => { setRoleTab('front_desk'); setError(null); }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    roleTab === 'front_desk'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <User className={`w-4 h-4 ${roleTab === 'front_desk' ? 'text-blue-600' : 'text-slate-400'}`} />
                  Front Desk
                </button>
              </div>
            </div>

            {/* Form */}
            {!showForgot ? (
              <form onSubmit={handleSignIn} className="px-8 py-6 space-y-5">

                {/* Title */}
                <p className="text-sm font-bold text-slate-700">
                  {roleTab === 'doctor' ? 'Doctor Login' : 'Front Desk Login'}
                </p>

                {/* Error */}
                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Email */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide">
                    {roleTab === 'doctor' ? 'Doctor Email' : 'Staff Email'}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder={roleTab === 'doctor' ? 'doctor@clinic.com' : 'staff@clinic.com'}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white transition-all"
                      autoComplete="email"
                      id="login-email"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => { setShowForgot(true); setForgotEmail(email); setError(null); }}
                      className="text-xs text-blue-600 hover:text-blue-700 font-semibold"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-12 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white transition-all"
                      autoComplete="current-password"
                      id="login-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      tabIndex={-1}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember me */}
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                    id="login-remember"
                  />
                  <span className="text-xs text-slate-600 font-medium">Keep me signed in</span>
                </label>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isLoading || !email || !password}
                  id="login-submit-btn"
                  className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm shadow-sm transition-all"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Forgot Password Form */
              <div className="px-8 py-6 space-y-5">
                <button
                  type="button"
                  onClick={() => { setShowForgot(false); setForgotSent(false); setError(null); }}
                  className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                >
                  ← Back to sign in
                </button>

                {!forgotSent ? (
                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Reset password</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Enter your registered email. We'll send a secure reset link.
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={e => setForgotEmail(e.target.value)}
                        placeholder="your@email.com"
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={forgotLoading || !forgotEmail}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-all"
                    >
                      {forgotLoading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                    <p className="font-bold">Reset email sent!</p>
                    <p className="text-xs mt-1">Check your inbox at <strong>{forgotEmail}</strong> for a password reset link.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer note */}
          <p className="text-center text-xs text-slate-400 mt-6">
            This is a clinical staff system. Accounts are provisioned by your administrator.
          </p>
          <p className="text-center text-[11px] text-slate-400 mt-1.5">
            All triage priority assessments require attending physician review.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]"><div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>}>
      <LoginForm />
    </Suspense>
  );
}

