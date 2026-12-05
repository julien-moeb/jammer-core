import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SESSION_COLORS } from '../data/sessions';
import type { SessionId } from '../types';

// ───────────────────────────── Icônes (traits SF Symbols simplifiés) ─────────────────────────────

const PATHS: Record<string, ReactNode> = {
  today: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />,
  program: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  library: (
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7.5v6M12 9.5l-4 2.5M12 9.5l4 2.5M12 13.5l-3 6M12 13.5l3 6" />
    </>
  ),
  history: <path d="M4 19V11M9.3 19V6M14.6 19v-5M20 19V8" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2L5.5 5.5" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />,
  pause: <path d="M8 5.5v13M16 5.5v13" strokeWidth="3.2" />,
  next: <path d="M6 5.5v13l9-6.5zM18 5.5v13" />,
  prev: <path d="M18 5.5v13l-9-6.5zM6 5.5v13" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chevron: <path d="M9 5.5l6.5 6.5L9 18.5" />,
  back: <path d="M15 5.5L8.5 12l6.5 6.5" />,
  music: <path d="M9 18V6l11-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" />,
  alert: <path d="M12 4l9 16H3zM12 10v4.5M12 17.5v.5" />,
  flame: <path d="M12 21c-4 0-6.5-2.6-6.5-6 0-3.8 3.5-6 4-10 2.5 1.5 4 4 4 6 1-1 1.5-2 1.6-3.2 1.9 1.8 3.4 4.4 3.4 7.2 0 3.4-2.5 6-6.5 6z" />,
  timer: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9.5 2.5h5" />
    </>
  ),
  hand: <path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5V4.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v4.5c0 4-2.5 7-6.5 7S7 18.5 5.5 16L3.6 13a1.5 1.5 0 0 1 2.5-1.6L7 13" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5v.5" />
    </>
  ),
  skate: (
    <>
      <path d="M5 5h4.5l1 6.5 6 1.5c1.7.4 3 1.9 3 3.6V17H4.5z" />
      <circle cx="7.5" cy="19.5" r="1.6" />
      <circle cx="16.5" cy="19.5" r="1.6" />
    </>
  ),
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" />,
  upload: <path d="M12 20V9M7 13.5l5-5 5 5M5 4.5h14" />,
};

export function Icon({ name, size = 22, className, strokeWidth = 2 }: { name: string; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

// ───────────────────────────── Composants ─────────────────────────────

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div className={`card ${onClick ? 'cursor-pointer transition active:scale-[0.985]' : ''} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
}

export function SessionBadge({ id, size = 44 }: { id: SessionId; size?: number }) {
  const c = SESSION_COLORS[id];
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[14px] font-bold"
      style={{ width: size, height: size, background: `${c}22`, color: c, fontSize: size * 0.45, boxShadow: `inset 0 0 0 1.5px ${c}55` }}
    >
      {id === 'C' ? <Icon name="skate" size={size * 0.55} /> : id}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="tap relative flex shrink-0 items-center"
    >
      <span
        className="block h-[31px] w-[51px] rounded-full transition-colors"
        style={{ background: checked ? 'var(--rest)' : 'var(--fill-strong)' }}
      />
      <span
        className="absolute top-1/2 h-[27px] w-[27px] -translate-y-1/2 rounded-full bg-white shadow transition-transform"
        style={{ left: 2, transform: `translate(${checked ? 20 : 0}px, -50%)` }}
      />
    </button>
  );
}

export function Segmented<T extends string | number>({
  value, options, onChange,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="fill flex rounded-[12px] p-[3px]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className="tap flex-1 rounded-[10px] px-2 text-[14px] font-semibold transition"
          style={value === o.value ? { background: 'var(--card-solid)', boxShadow: '0 2px 8px rgba(0,0,0,.18)' } : { color: 'var(--muted)' }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, children, title, z = 50 }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; z?: number }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  // Portail vers <body> : un parent animé (transform) piégerait sinon le position: fixed.
  return createPortal(
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: z }}>
      <div className="fade-in absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        className="sheet-in safe-bottom relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] px-5 pt-3"
        style={{ background: 'var(--bg-elev)' }}
      >
        <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between px-5 pb-2 pt-1" style={{ background: 'var(--bg-elev)' }}>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full" style={{ background: 'var(--fill-strong)' }} />
        </div>
        <div className="flex items-start justify-between gap-3">
          {title && <h2 className="text-[22px] font-bold leading-tight">{title}</h2>}
          <button onClick={onClose} className="tap fill -mr-1 -mt-1 ml-auto flex items-center justify-center rounded-full" aria-label="Fermer">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="pb-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Anneau de progression (style Fitness+). */
export function Ring({
  value, max, size = 120, stroke = 14, color = 'var(--work)', track = 'var(--fill-strong)', children, gradient,
}: {
  value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode;
  gradient?: [string, string];
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const gid = `ring-${size}-${stroke}-${gradient?.join('')}`.replace(/[^a-z0-9-]/gi, '');
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {gradient && (
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={gradient[0]} />
              <stop offset="1" stopColor={gradient[1]} />
            </linearGradient>
          </defs>
        )}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={gradient ? `url(#${gid})` : color}
          strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset .35s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Pill({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold"
      style={color ? { background: `${color}22`, color } : { background: 'var(--fill)', color: 'var(--muted)' }}
    >
      {children}
    </span>
  );
}

export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="safe-top flex items-end justify-between gap-3 px-1 pb-3">
      <div>
        {subtitle && <div className="muted text-[13px] font-semibold uppercase tracking-wide">{subtitle}</div>}
        <h1 className="large-title">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Modal({ open, children }: { open: boolean; children: ReactNode }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-5">
      <div className="fade-in absolute inset-0 bg-black/60" />
      <div className="fade-in relative w-full max-w-md rounded-[24px] p-5" style={{ background: 'var(--bg-elev)' }}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return <img src="icons/apple-touch-icon.png" alt="" width={size} height={size} className="rounded-[22%]" />;
}
