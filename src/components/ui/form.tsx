'use client';

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { Check } from 'lucide-react';
import { PRIORITY_META, PRIORITIES } from '@/lib/constants';
import type { Priority } from '@/lib/database.types';

/* Interactive form primitives. Every touch target is >= 44px tall so the
   capture flow works one-handed on a phone at a crowded booth. */

const inputBase =
  'w-full min-h-11 rounded-lg border border-ink-600 bg-ink-900 px-3 text-mist-100 placeholder:text-ink-500 ' +
  'transition-colors focus:border-beam-400 focus:outline-none disabled:opacity-60';

export function Label({
  children,
  required,
  hint,
}: {
  children: ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label className="text-xs font-medium tracking-wide text-mist-300 uppercase">
        {children}
        {required && <span className="ml-1 text-hot-500">*</span>}
      </label>
      {hint && <span className="text-[11px] text-mist-500">{hint}</span>}
    </div>
  );
}

export function TextInput({
  label,
  required,
  hint,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
}) {
  return (
    <div>
      {label && (
        <Label required={required} hint={hint}>
          {label}
        </Label>
      )}
      <input
        {...props}
        aria-invalid={error ? true : undefined}
        className={`${inputBase} ${error ? 'border-hot-500' : ''} ${props.className ?? ''}`}
      />
      {error && <p className="mt-1 text-xs text-hot-500">{error}</p>}
    </div>
  );
}

export function TextArea({
  label,
  required,
  hint,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div>
      {label && (
        <Label required={required} hint={hint}>
          {label}
        </Label>
      )}
      <textarea
        {...props}
        className={`${inputBase} py-2.5 leading-relaxed ${props.className ?? ''}`}
      />
    </div>
  );
}

export function Select({
  label,
  required,
  hint,
  placeholder,
  options,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      {label && (
        <Label required={required} hint={hint}>
          {label}
        </Label>
      )}
      <select {...props} className={`${inputBase} pr-8 ${props.className ?? ''}`}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Single-choice chips — replaces a dropdown wherever the option list is
 *  short enough to tap directly. Fewer taps than opening a native picker. */
export function ChipGroup<T extends string>({
  label,
  required,
  options,
  value,
  onChange,
  columns,
  allowClear = true,
}: {
  label?: string;
  required?: boolean;
  options: readonly T[];
  value: T | null;
  onChange: (v: T | null) => void;
  columns?: 2 | 3;
  allowClear?: boolean;
}) {
  const grid =
    columns === 2 ? 'grid grid-cols-2 gap-2' : columns === 3 ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-2';

  return (
    <div>
      {label && <Label required={required}>{label}</Label>}
      <div className={grid}>
        {options.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(active && allowClear ? null : opt)}
              aria-pressed={active}
              className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors ${
                active
                  ? 'border-beam-400 bg-beam-400/12 text-beam-300'
                  : 'border-ink-600 bg-ink-900 text-mist-300 active:bg-ink-800'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Multi-choice chips (product interest, requirement types). */
export function MultiChipGroup({
  label,
  options,
  values,
  onChange,
  columns,
}: {
  label?: string;
  options: { value: string; label: string }[];
  values: string[];
  onChange: (v: string[]) => void;
  columns?: 2 | 3;
}) {
  const grid =
    columns === 2 ? 'grid grid-cols-2 gap-2' : columns === 3 ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-2';

  const toggle = (v: string) =>
    onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);

  return (
    <div>
      {label && <Label>{label}</Label>}
      <div className={grid}>
        {options.map((opt) => {
          const active = values.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              aria-pressed={active}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 text-left text-sm font-medium transition-colors ${
                active
                  ? 'border-beam-400 bg-beam-400/12 text-beam-300'
                  : 'border-ink-600 bg-ink-900 text-mist-300 active:bg-ink-800'
              }`}
            >
              <span className="min-w-0 truncate">{opt.label}</span>
              {active && <Check className="size-4 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The three priority buttons — the most consequential control in the app,
 *  so they are oversized and carry their qualifying definition inline. */
export function PriorityPicker({
  value,
  recommended,
  onChange,
}: {
  value: Priority | null;
  recommended: Priority | null;
  onChange: (p: Priority) => void;
}) {
  return (
    <div className="space-y-2">
      {PRIORITIES.map((p) => {
        const meta = PRIORITY_META[p];
        const active = value === p;
        return (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-pressed={active}
            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
              active
                ? `${meta.border} ${meta.bg}`
                : 'border-ink-600 bg-ink-900 active:bg-ink-800'
            }`}
          >
            <span className={`size-3 shrink-0 rounded-full ${meta.dot}`} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className={`block text-base font-bold tracking-wide ${active ? meta.text : 'text-mist-100'}`}>
                {meta.label}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-mist-500">{meta.blurb}</span>
            </span>
            {recommended === p && (
              <span className="shrink-0 rounded-md border border-ink-600 bg-ink-800 px-2 py-0.5 text-[10px] tracking-wide text-mist-500 uppercase">
                Suggested
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink-600 bg-ink-900 p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[var(--color-beam-400)]"
      />
      <span className="text-sm leading-snug text-mist-300">{children}</span>
    </label>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-beam-500 text-ink-950 font-semibold hover:bg-beam-400 active:bg-beam-600',
    secondary: 'border border-ink-600 bg-ink-800 text-mist-100 hover:border-ink-500 active:bg-ink-700',
    ghost: 'text-mist-300 hover:bg-ink-800 hover:text-mist-100',
    danger: 'border border-hot-500/50 bg-hot-500/10 text-hot-500 hover:bg-hot-500/20',
  } as const;

  const sizes = {
    sm: 'min-h-9 px-3 text-xs',
    md: 'min-h-11 px-4 text-sm',
    lg: 'min-h-13 px-5 text-base',
  } as const;

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}
