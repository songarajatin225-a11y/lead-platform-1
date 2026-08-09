/** Formatting helpers. Locale is pinned to en-IN — TEAL's exhibitions and
 *  users are India-based, and a mixed locale in an export is worse than a
 *  fixed one. */

const DATE_FMT = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const DATETIME_FMT = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const SHORT_FMT = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' });

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? '—' : DATE_FMT.format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? '—' : DATETIME_FMT.format(d);
}

export function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? '—' : SHORT_FMT.format(d);
}

/** Indian numbering for project values: ₹1,25,00,000 rather than ₹12,500,000. */
export function formatCurrency(value: number | null | undefined, currency = 'INR'): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

/** Compact form for KPI tiles: ₹1.25 Cr, ₹45.0 L. */
export function formatCompactCurrency(value: number | null | undefined): string {
  if (!value) return '₹0';
  if (value >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`;
  if (value >= 1e5) return `₹${(value / 1e5).toFixed(1)} L`;
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "Overdue by 3 days" / "Due today" / "In 5 days" for the follow-up screens. */
export function dueLabel(dueDate: string): { label: string; tone: 'hot' | 'warm' | 'neutral' } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  const diff = Math.round((due.getTime() - today.getTime()) / 86_400_000);

  if (diff < 0) return { label: `Overdue by ${Math.abs(diff)} day${diff === -1 ? '' : 's'}`, tone: 'hot' };
  if (diff === 0) return { label: 'Due today', tone: 'warm' };
  if (diff === 1) return { label: 'Due tomorrow', tone: 'neutral' };
  return { label: `In ${diff} days`, tone: 'neutral' };
}
