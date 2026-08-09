import type { ReactNode } from 'react';
import { PRIORITY_META } from '@/lib/constants';
import type { Priority } from '@/lib/database.types';

/* Server-safe presentational primitives (no client hooks). */

export function Card({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}) {
  return (
    <Tag
      className={`print-plain rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 ${className}`}
    >
      {children}
    </Tag>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card as="section" className={className}>
      <header className="flex items-start justify-between gap-3 border-b border-ink-700 px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-mist-100 uppercase">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-mist-500">{description}</p>}
        </div>
        {action}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-mist-100 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-mist-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function PriorityBadge({ priority, size = 'md' }: { priority: Priority; size?: 'sm' | 'md' }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${meta.bg} ${meta.border} ${meta.text} ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} aria-hidden />
      {meta.label}
    </span>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'beam' | 'ok' | 'warm' | 'hot';
}) {
  const tones = {
    neutral: 'border-ink-600 bg-ink-800 text-mist-300',
    beam: 'border-beam-400/40 bg-beam-400/10 text-beam-300',
    ok: 'border-ok-500/35 bg-ok-500/10 text-ok-500',
    warm: 'border-warm-500/35 bg-warm-500/10 text-warm-500',
    hot: 'border-hot-500/35 bg-hot-500/10 text-hot-500',
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function ScoreDial({ score, size = 72 }: { score: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = clamped >= 65 ? 'HOT' : clamped >= 35 ? 'WARM' : 'COLD';
  const stroke =
    tone === 'HOT' ? 'var(--color-hot-500)' : tone === 'WARM' ? 'var(--color-warm-500)' : 'var(--color-cold-500)';

  const r = 30;
  const circumference = 2 * Math.PI * r;
  const dash = (clamped / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90" aria-hidden>
        <circle cx="36" cy="36" r={r} fill="none" stroke="var(--color-ink-700)" strokeWidth="7" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg leading-none font-semibold text-mist-100">{clamped}</span>
        <span className="text-[9px] tracking-wider text-mist-500">/100</span>
      </div>
      <span className="sr-only">Lead score {clamped} out of 100</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-ink-700 px-6 py-12 text-center">
      <p className="text-sm font-medium text-mist-300">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-mist-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  tone = 'neutral',
  href,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: 'neutral' | 'hot' | 'warm' | 'cold' | 'beam';
  href?: string;
}) {
  const accents = {
    neutral: 'text-mist-100',
    hot: 'text-hot-500',
    warm: 'text-warm-500',
    cold: 'text-cold-500',
    beam: 'text-beam-400',
  } as const;

  const inner = (
    <>
      <p className="text-[11px] font-medium tracking-wide text-mist-500 uppercase">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums sm:text-3xl ${accents[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-mist-500">{hint}</p>}
    </>
  );

  const base =
    'print-plain block rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4 transition-colors';

  return href ? (
    <a href={href} className={`${base} hover:border-beam-400/40 hover:bg-ink-800`}>
      {inner}
    </a>
  ) : (
    <div className={base}>{inner}</div>
  );
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-wide text-mist-500 uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm break-words text-mist-100">
        {value === null || value === undefined || value === '' ? (
          <span className="text-ink-500">—</span>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}
