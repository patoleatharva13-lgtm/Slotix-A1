import React from 'react';
import { Loader2 } from 'lucide-react';

/** Shared surface and control styles for the Super Admin console. */
export const card = 'rounded-2xl border border-white/[0.08] bg-[#101715]';
export const innerCard = 'rounded-xl border border-white/[0.08] bg-[#141D1B]';
export const microLabel =
  'text-[10px] font-semibold uppercase tracking-widest text-zinc-500';
export const inputClass =
  'w-full rounded-lg border border-white/[0.08] bg-[#0B100F] px-3 py-2 text-sm text-white placeholder:text-zinc-600 outline-none transition-colors focus:border-[#00E5BE]/50';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#00E5BE] px-4 py-2 text-xs font-semibold text-[#061A17] transition-colors hover:bg-[#00cca8] disabled:cursor-not-allowed disabled:opacity-50';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#16201E] px-4 py-2 text-xs font-semibold text-[#D7E6E2] transition-colors hover:border-[#00E5BE]/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50';

type PillTone = 'mint' | 'rose' | 'amber' | 'slate' | 'blue';

const PILL_TONE: Record<PillTone, string> = {
  mint: 'border-[#00E5BE]/20 bg-[#00E5BE]/10 text-[#00E5BE]',
  rose: 'border-[#F43F5E]/25 bg-[#F43F5E]/10 text-[#F43F5E]',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  slate: 'border-white/[0.08] bg-white/[0.04] text-zinc-400',
  blue: 'border-sky-400/25 bg-sky-400/10 text-sky-300',
};

export function Pill({
  tone = 'mint',
  dot = false,
  children,
}: {
  tone?: PillTone;
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${PILL_TONE[tone]}`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[11px] text-zinc-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading platform data…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-xs text-zinc-500">
      <Loader2 className="h-4 w-4 animate-spin text-[#00E5BE]" />
      {label}
    </div>
  );
}

export function EmptyBlock({
  title,
  hint,
  icon: Icon,
}: {
  title: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
      {Icon && <Icon className="h-6 w-6 text-zinc-600" />}
      <p className="text-xs font-medium text-zinc-400">{title}</p>
      {hint && <p className="max-w-sm text-[11px] text-zinc-600">{hint}</p>}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className={microLabel}>{label}</span>
      {children}
      {hint && <span className="block text-[10px] text-zinc-600">{hint}</span>}
    </label>
  );
}

/** Formats an integer paise amount as an Indian rupee label. */
export function inr(cents: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format((cents || 0) / 100);
}

export function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
