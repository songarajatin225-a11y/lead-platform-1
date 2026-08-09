'use client';

import { useRef, useState } from 'react';
import { Camera, Info, Loader2, X } from 'lucide-react';
import type { OcrResult } from '@/lib/ocr';
import { Button, TextInput } from '@/components/ui/form';

/**
 * Business-card capture.
 *
 * The camera path and the review-and-correct step are complete; extraction is
 * delegated to /api/ocr, which returns 501 until a provider is configured.
 * When that happens the operator can still type the fields in from the photo
 * on screen, so the feature degrades to "a bigger picture of the card" rather
 * than a dead end.
 */
export function BusinessCardScanner({
  onClose,
  onApply,
}: {
  onClose: () => void;
  onApply: (fields: OcrResult) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [fields, setFields] = useState<OcrResult>({});

  async function handleFile(file: File) {
    setBusy(true);
    setNotice(null);
    setPreview(URL.createObjectURL(file));

    try {
      const body = new FormData();
      body.append('image', file);

      const res = await fetch('/api/ocr', { method: 'POST', body });

      if (res.status === 501) {
        setNotice(
          'Automatic extraction is not enabled on this deployment. Type the details from the card below — the photo stays on screen while you do.',
        );
        return;
      }

      if (!res.ok) throw new Error(`Extraction failed (${res.status})`);

      const result = (await res.json()) as OcrResult;
      setFields(result);
      setNotice('Check each field before applying — extraction is a suggestion, not a source of truth.');
    } catch (err) {
      setNotice(
        err instanceof Error
          ? `${err.message}. Enter the details manually below.`
          : 'Extraction failed. Enter the details manually below.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-ink-950"
      role="dialog"
      aria-modal="true"
      aria-label="Scan business card"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-ink-700 px-4 safe-top">
        <h2 className="text-sm font-semibold tracking-wide text-mist-100 uppercase">
          Scan Business Card
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="flex size-10 items-center justify-center rounded-lg text-mist-500"
        >
          <X className="size-5" aria-hidden />
          <span className="sr-only">Close</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        {/* `capture="environment"` opens the rear camera directly on mobile and
            falls back to a file picker on desktop. */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />

        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- object URL from the device camera, not a remote asset
          <img
            src={preview}
            alt="Captured business card"
            className="mb-4 w-full rounded-xl border border-ink-700 object-contain"
          />
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex min-h-52 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-ink-600 text-mist-500"
          >
            <Camera className="size-9 text-beam-400" aria-hidden />
            <span className="text-sm font-medium">Tap to open camera</span>
            <span className="text-xs">Place the card flat and fill the frame</span>
          </button>
        )}

        {busy && (
          <p className="flex items-center gap-2 text-sm text-mist-500">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Reading card…
          </p>
        )}

        {notice && (
          <p className="mb-4 flex items-start gap-2 rounded-lg border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-mist-500">
            <Info className="mt-0.5 size-4 shrink-0 text-beam-400" aria-hidden />
            {notice}
          </p>
        )}

        {preview && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              label="Full Name"
              value={fields.full_name ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, full_name: e.target.value }))}
            />
            <TextInput
              label="Company"
              value={fields.company_name ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, company_name: e.target.value }))}
            />
            <TextInput
              label="Designation"
              value={fields.designation ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, designation: e.target.value }))}
            />
            <TextInput
              label="Email"
              type="email"
              value={fields.email ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, email: e.target.value }))}
            />
            <TextInput
              label="Mobile"
              type="tel"
              value={fields.mobile ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, mobile: e.target.value }))}
            />
            <TextInput
              label="Website"
              value={fields.website ?? ''}
              onChange={(e) => setFields((f) => ({ ...f, website: e.target.value }))}
            />
          </div>
        )}
      </div>

      <footer className="flex shrink-0 gap-2 border-t border-ink-700 p-3 safe-bottom">
        <Button variant="secondary" onClick={() => fileRef.current?.click()} className="flex-1">
          {preview ? 'Retake' : 'Open Camera'}
        </Button>
        <Button
          onClick={() => onApply(fields)}
          disabled={!preview}
          className="flex-1"
        >
          Apply to Form
        </Button>
      </footer>
    </div>
  );
}
