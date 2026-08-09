'use client';

import { useState } from 'react';
import { FileSpreadsheet, FileText, Loader2, Printer } from 'lucide-react';
import { exportLeads } from '@/lib/client/export';

/**
 * Report output.
 *
 * PDF goes through the browser's own print pipeline rather than a PDF
 * library: it keeps ~500KB out of the bundle, renders exactly what is on
 * screen, and the print stylesheet already switches the report to a light,
 * ink-friendly layout with a TEAL letterhead.
 */
export function ReportToolbar({ exhibitionId }: { exhibitionId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(format: 'csv' | 'xlsx') {
    setBusy(true);
    setError(null);
    const result = await exportLeads({ exhibitionId }, format);
    if (!result.ok) setError(result.error);
    setBusy(false);
  }

  const cls =
    'inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-600 bg-ink-850 px-3.5 text-sm font-medium text-mist-100 disabled:opacity-50';

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => window.print()} className={cls}>
          <Printer className="size-4" aria-hidden />
          PDF
        </button>
        <button type="button" disabled={busy} onClick={() => void run('xlsx')} className={cls}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <FileSpreadsheet className="size-4" aria-hidden />
          )}
          Excel
        </button>
        <button type="button" disabled={busy} onClick={() => void run('csv')} className={cls}>
          <FileText className="size-4" aria-hidden />
          CSV
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-hot-500">
          {error}
        </p>
      )}
    </div>
  );
}
