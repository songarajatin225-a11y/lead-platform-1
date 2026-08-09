'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import { Button } from '@/components/ui/form';

/**
 * QR code, rendered in the browser.
 *
 * Previously a server route; on a static host the code is generated here
 * instead. `qrcode` is loaded on demand so it stays out of the initial bundle
 * — booth staff capturing leads never load this screen.
 */
export function QrPanel({ url, caption }: { url: string; caption: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const QRCode = (await import('qrcode')).default;
        const markup = await QRCode.toString(url, {
          type: 'svg',
          // High correction: booth codes get printed, taped to acrylic stands
          // and scanned at an angle under exhibition lighting.
          errorCorrectionLevel: 'H',
          margin: 1,
          width: 512,
          color: { dark: '#0B1220', light: '#FFFFFF' },
        });
        if (!cancelled) setSvg(markup);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard is unavailable over plain http in some browsers; the URL is
      // printed below either way.
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex min-h-48 items-center justify-center rounded-xl bg-white p-3">
        {svg ? (
          <div
            className="size-44 [&>svg]:size-full"
            // Markup comes from the qrcode library rendering a URL we built,
            // never from user input.
            dangerouslySetInnerHTML={{ __html: svg }}
            role="img"
            aria-label={`QR code linking to ${url}`}
          />
        ) : failed ? (
          <p className="px-4 text-center text-xs text-ink-900">
            Could not render the QR code. The link below still works.
          </p>
        ) : (
          <span className="text-xs text-ink-500">Generating…</span>
        )}
      </div>

      <p className="text-center text-xs font-medium text-mist-300">{caption}</p>
      <p className="rounded-lg border border-ink-700 bg-ink-900 p-2 text-center text-[11px] break-all text-mist-500">
        {url}
      </p>

      <div className="grid grid-cols-2 gap-2 no-print">
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="size-3.5" aria-hidden />
          Print
        </Button>
      </div>
    </div>
  );
}
