'use client';

import React from 'react';

interface LifelineLogoProps {
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Show the wordmark alongside the icon */
  showWordmark?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Whether to show the badge pill */
  showBadge?: boolean;
}

/**
 * LifeLine Brand Mark
 * ECG pulse line integrated with the wordmark.
 * Blue + Cyan — LifeLine brand identity.
 * Reusable across login, nav, dashboards.
 */
export default function LifelineLogo({
  size = 'md',
  showWordmark = true,
  className = '',
  showBadge = false,
}: LifelineLogoProps) {
  const iconSizes = {
    sm: { icon: 28, text: 'text-sm', sub: 'text-[10px]', gap: 'gap-2' },
    md: { icon: 36, text: 'text-lg',  sub: 'text-[11px]', gap: 'gap-2.5' },
    lg: { icon: 48, text: 'text-2xl', sub: 'text-xs',    gap: 'gap-3' },
  };
  const s = iconSizes[size];

  return (
    <div className={`flex items-center ${s.gap} ${className}`}>
      {/* Icon: Blue square with ECG pulse SVG */}
      <div
        className="relative rounded-xl bg-blue-600 flex items-center justify-center shadow-sm flex-shrink-0"
        style={{ width: s.icon, height: s.icon }}
      >
        <svg
          viewBox="0 0 32 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: s.icon * 0.75, height: s.icon * 0.5 }}
          aria-hidden="true"
        >
          {/* ECG / heartbeat pulse path */}
          <path
            d="M0 10 L5 10 L7 4 L10 16 L13 7 L15 13 L17 10 L32 10"
            stroke="#67E8F9"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>

      {/* Wordmark */}
      {showWordmark && (
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`font-bold text-slate-900 tracking-tight leading-none ${s.text}`}
            >
              LifeLine
            </span>
            {showBadge && (
              <span className="bg-blue-50 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-200 uppercase leading-none">
                Clinical
              </span>
            )}
          </div>
          <p className={`text-slate-500 font-medium leading-none mt-0.5 ${s.sub}`}>
            Clinical Triage Platform
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * White variant for use on dark backgrounds (login panel left side).
 */
export function LifelineLogoWhite({
  size = 'md',
  className = '',
}: Pick<LifelineLogoProps, 'size' | 'className'>) {
  const iconSizes = {
    sm: { icon: 28, text: 'text-sm',  sub: 'text-[10px]', gap: 'gap-2' },
    md: { icon: 36, text: 'text-lg',  sub: 'text-[11px]', gap: 'gap-2.5' },
    lg: { icon: 52, text: 'text-2xl', sub: 'text-xs',     gap: 'gap-3' },
  };
  const s = iconSizes[size];

  return (
    <div className={`flex items-center ${s.gap} ${className}`}>
      <div
        className="relative rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0 border border-white/20"
        style={{ width: s.icon, height: s.icon }}
      >
        <svg
          viewBox="0 0 32 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ width: s.icon * 0.75, height: s.icon * 0.5 }}
          aria-hidden="true"
        >
          <path
            d="M0 10 L5 10 L7 4 L10 16 L13 7 L15 13 L17 10 L32 10"
            stroke="#67E8F9"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>
      <div>
        <div className={`font-bold text-white tracking-tight leading-none ${s.text}`}>
          LifeLine
        </div>
        <p className={`text-blue-100/80 font-medium leading-none mt-0.5 ${s.sub}`}>
          Clinical Triage Platform
        </p>
      </div>
    </div>
  );
}

/**
 * Icon-only variant (for compact spaces like mobile nav).
 */
export function LifelineLogoIcon({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`rounded-xl bg-blue-600 flex items-center justify-center shadow-sm flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label="LifeLine"
    >
      <svg
        viewBox="0 0 32 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: size * 0.75, height: size * 0.5 }}
        aria-hidden="true"
      >
        <path
          d="M0 10 L5 10 L7 4 L10 16 L13 7 L15 13 L17 10 L32 10"
          stroke="#67E8F9"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
