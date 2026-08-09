'use client';

import { useState, useTransition } from 'react';
import { Plus } from 'lucide-react';
import type { ProductRow } from '@/lib/database.types';
import { createProduct, toggleProduct } from '@/lib/client/mutations';
import { Button, Select, TextInput } from '@/components/ui/form';

export function ProductManager({
  products,
  onChanged,
}: {
  products: ProductRow[];
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'LASER' | 'AUTOMATION'>('LASER');

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? 'Something went wrong');
      else onChanged();
    });
  }

  const groups: { label: string; items: ProductRow[] }[] = [
    { label: 'Laser', items: products.filter((p) => p.category === 'LASER') },
    { label: 'Automation', items: products.filter((p) => p.category === 'AUTOMATION') },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <TextInput
            label="New Product"
            placeholder="e.g. Green Laser Marking"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'LASER' | 'AUTOMATION')}
            options={[
              { value: 'LASER', label: 'Laser' },
              { value: 'AUTOMATION', label: 'Automation' },
            ]}
          />
          <Button
            disabled={pending || name.trim().length < 2}
            onClick={() =>
              run(async () => {
                const result = await createProduct({ name, category });
                if (result.ok) setName('');
                return result;
              })
            }
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-sm text-hot-500">
            {error}
          </p>
        )}
      </div>

      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="mb-2 text-xs font-semibold tracking-widest text-beam-400 uppercase">
            {group.label} · {group.items.length}
          </h2>
          <ul className="space-y-1.5">
            {group.items.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-850/80 px-3.5 py-2.5"
              >
                <span className={`text-sm ${p.is_active ? 'text-mist-100' : 'text-ink-500 line-through'}`}>
                  {p.name}
                </span>
                <Button
                  size="sm"
                  variant={p.is_active ? 'ghost' : 'secondary'}
                  disabled={pending}
                  onClick={() => run(() => toggleProduct(p.id, !p.is_active))}
                >
                  {p.is_active ? 'Hide' : 'Show'}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="text-xs leading-relaxed text-mist-500">
        Hiding a product removes it from the capture form but leaves it on leads that already
        reference it, so historical reports stay accurate.
      </p>
    </div>
  );
}
