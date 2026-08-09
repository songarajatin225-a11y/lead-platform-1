'use client';

import { useState } from 'react';
import { Check, ChevronDown, Presentation } from 'lucide-react';
import type { ExhibitionRow } from '@/lib/database.types';

export function ExhibitionSelector({
  exhibitions,
  selected,
  onSelect,
}: {
  exhibitions: ExhibitionRow[];
  selected: ExhibitionRow | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const label = selected?.name ?? 'No exhibition';

  // With a single exhibition there is nothing to switch between — render the
  // name as plain context rather than an interactive control that does nothing.
  if (exhibitions.length <= 1) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <Presentation className="size-4 shrink-0 text-beam-400" aria-hidden />
        <span className="truncate text-sm font-medium text-mist-100">{label}</span>
      </div>
    );
  }

  function choose(id: string) {
    setOpen(false);
    onSelect(id);
  }

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex min-h-9 w-full max-w-[16rem] items-center gap-2 rounded-lg border border-ink-700 bg-ink-850 px-2.5 text-sm text-mist-100"
      >
        <Presentation className="size-4 shrink-0 text-beam-400" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left font-medium">{label}</span>
        <ChevronDown className="size-4 shrink-0 text-mist-500" aria-hidden />
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close exhibition list"
          />
          <ul
            role="listbox"
            className="absolute top-full left-0 z-50 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-ink-700 bg-ink-850 p-1 shadow-xl shadow-ink-950/60"
          >
            {exhibitions.map((ex) => {
              const active = ex.id === selected?.id;
              return (
                <li key={ex.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => choose(ex.id)}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2.5 text-left text-sm ${
                      active ? 'bg-beam-400/12 text-beam-300' : 'text-mist-300 hover:bg-ink-800'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{ex.name}</span>
                      <span className="block truncate text-[11px] text-mist-500">
                        {ex.code}
                        {ex.city ? ` · ${ex.city}` : ''}
                        {ex.is_active ? ' · Active' : ''}
                      </span>
                    </span>
                    {active && <Check className="size-4 shrink-0" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
