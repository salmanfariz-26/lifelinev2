'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import LifelineLogo, { LifelineLogoIcon } from '@/components/LifelineLogo';
import {
  Stethoscope, User, LogOut, ChevronDown,
  LayoutDashboard, Users, ShieldCheck, Activity,
  Menu, X, UserCheck, Layers
} from 'lucide-react';

interface NavProfile {
  name: string;
  role: string;
  specialization?: string;
}

export default function AuthenticatedNav() {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();

  const [profile, setProfile] = useState<NavProfile | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    async function fetchProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: prof } = await supabase
        .from('profiles')
        .select('name, role, specialization')
        .eq('id', user.id)
        .single();

      if (!prof) return;

      let specialization: string | undefined = prof.specialization;
      if (!specialization && prof.role === 'doctor') {
        const { data: doc } = await supabase
          .from('doctors')
          .select('specialty_id, specialties(name)')
          .eq('id', user.id)
          .single();
        specialization = (doc?.specialties as any)?.name;
      }

      setProfile({ name: prof.name, role: prof.role, specialization });
    }
    fetchProfile();
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Sign out error:', err);
    } finally {
      router.push('/login');
      router.refresh();
    }
  };

  const isDoctor = profile?.role === 'doctor';
  const isFrontDesk = profile?.role === 'front_desk';

  const doctorLinks = [
    { href: '/doctor/dashboard', label: 'My Queue', icon: Stethoscope },
  ];

  const frontDeskLinks = [
    { href: '/frontdesk/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/frontdesk/queue', label: 'Patient Queue', icon: Users },
  ];

  const navLinks = isDoctor ? doctorLinks : isFrontDesk ? frontDeskLinks : [];

  const roleLabel = isDoctor
    ? profile?.specialization || 'Doctor'
    : isFrontDesk
    ? 'Front Desk'
    : '';

  const roleColor = isDoctor
    ? 'bg-blue-100 text-blue-800 border-blue-200'
    : 'bg-cyan-100 text-cyan-800 border-cyan-200';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href={isDoctor ? '/doctor/dashboard' : '/frontdesk/dashboard'} className="group">
          <LifelineLogo size="sm" showWordmark showBadge={false} />
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all ${
                pathname.startsWith(href)
                  ? 'bg-blue-50 text-blue-700 border border-blue-100'
                  : 'text-slate-600 hover:text-blue-700 hover:bg-blue-50/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Right: User info + logout */}
        <div className="flex items-center gap-3">
          {profile && (
            <div className="hidden sm:flex items-center gap-2.5 relative">
              <button
                onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-all text-sm"
                id="user-menu-btn"
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold ${isDoctor ? 'bg-blue-600' : 'bg-cyan-600'}`}>
                  {profile.name.charAt(0)}
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-slate-900 leading-none">{profile.name}</div>
                  <div className="text-[11px] text-slate-500 leading-none mt-0.5">{roleLabel}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Dropdown */}
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                      <p className="text-sm font-bold text-slate-900">{profile.name}</p>
                      <span className={`mt-1 inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleColor}`}>
                        {roleLabel}
                      </span>
                    </div>
                    <div className="p-1">
                      <button
                        onClick={handleSignOut}
                        disabled={isSigningOut}
                        id="sign-out-btn"
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        {isSigningOut ? 'Signing out...' : 'Sign out'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Toggle menu"
            id="mobile-menu-btn"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                pathname.startsWith(href)
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
          {profile && (
            <>
              <div className="border-t border-slate-100 pt-2 mt-2">
                <div className="px-3 py-1.5 text-xs text-slate-500">Signed in as <strong>{profile.name}</strong></div>
                <button
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-colors font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  {isSigningOut ? 'Signing out...' : 'Sign out'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}
