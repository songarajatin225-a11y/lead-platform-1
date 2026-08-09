'use client';

import { useState, useTransition } from 'react';
import type { LeadScoreRuleRow } from '@/lib/database.types';
import { toggleScoringRule, updateScoringRule } from '@/lib/client/mutations';
import { Button } from '@/components/ui/form';

export function ScoringEditor({
  rules,
  onChanged,
}: {
  rules: LeadScoreRuleRow[];
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, number>>(
    Object.fromEntries(rules.map((r) => [r.id, r.points])),
  );

  const total = rules.reduce((sum, r) => sum + (r.is_active ? (draft[r.id] ?? r.points) : 0), 0);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? 'Something went wrong');
      else onChanged();
    });
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 p-3"
          >
            <span
              className={`min-w-0 flex-1 text-sm ${rule.is_active ? 'text-mist-100' : 'text-ink-500'}`}
            >
              {rule.label}
            </span>

            <input
              type="number"
              min={0}
              max={100}
              value={draft[rule.id] ?? rule.points}
              disabled={pending || !rule.is_active}
              onChange={(e) =>
                setDraft((d) => ({ ...d, [rule.id]: Number(e.target.value) }))
              }
              onBlur={() => {
                const next = draft[rule.id];
                if (next !== undefined && next !== rule.points) {
                  run(() => updateScoringRule(rule.id, next));
                }
              }}
              className="w-20 min-h-10 rounded-lg border border-ink-600 bg-ink-850 px-2 text-right text-sm tabular-nums text-mist-100 disabled:opacity-50"
              aria-label={`Points for ${rule.label}`}
            />

            <Button
              size="sm"
              variant={rule.is_active ? 'ghost' : 'secondary'}
              disabled={pending}
              onClick={() => run(() => toggleScoringRule(rule.id, !rule.is_active))}
            >
              {rule.is_active ? 'Disable' : 'Enable'}
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-900 px-3 py-2.5">
        <span className="text-sm text-mist-500">Maximum achievable score</span>
        <span
          className={`text-sm font-semibold tabular-nums ${
            total === 100 ? 'text-ok-500' : 'text-warm-500'
          }`}
        >
          {total} / 100
        </span>
      </div>

      {total !== 100 && (
        <p className="text-xs leading-relaxed text-warm-500">
          The active criteria add up to {total}, not 100. Scores are clamped to 0–100, so a total
          above 100 makes the top of the range unreachable in practice and a total below it means
          no lead can ever score full marks. Both are allowed — just make sure it is deliberate.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-hot-500">
          {error}
        </p>
      )}
    </div>
  );
}
