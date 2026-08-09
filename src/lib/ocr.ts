/**
 * Business-card OCR abstraction.
 *
 * No OCR vendor is wired up yet. The interface, the capture UI and the
 * review-and-correct step are all in place, so integrating a provider later
 * means implementing `OcrProvider` and returning it from `getOcrProvider()` —
 * no changes to the capture flow.
 *
 * Whichever provider is chosen, the card image must be sent from a server
 * route, not the browser: the API key stays server-side, and the image is
 * personal data that should not transit a third party without that boundary.
 */

export interface OcrResult {
  full_name?: string;
  company_name?: string;
  designation?: string;
  email?: string;
  mobile?: string;
  website?: string;
  city?: string;
  country?: string;
  /** 0-1 confidence, when the provider reports one. */
  confidence?: number;
  /** Raw text, shown to the user so nothing the card contained is lost. */
  raw_text?: string;
}

export interface OcrProvider {
  readonly name: string;
  extract(image: Blob): Promise<OcrResult>;
}

export class OcrUnavailableError extends Error {
  constructor() {
    super('Business card scanning is not configured on this deployment.');
    this.name = 'OcrUnavailableError';
  }
}

export function isOcrConfigured(): boolean {
  return Boolean(process.env.OCR_PROVIDER && process.env.OCR_API_KEY);
}

export function getOcrProvider(): OcrProvider | null {
  if (!isOcrConfigured()) return null;

  // Add provider implementations here, selected by process.env.OCR_PROVIDER.
  return null;
}

/**
 * Best-effort field extraction from raw OCR text.
 *
 * Kept separate from the provider so it can be reused regardless of vendor,
 * and unit-tested without a network call. Everything it produces is treated
 * as a suggestion — the user confirms each field before it reaches the form.
 */
export function parseCardText(text: string): OcrResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const urlMatch = text.match(/\b(?:https?:\/\/)?(?:www\.)?([\w-]+\.(?:com|in|net|org|co|io)[\w./-]*)/i);
  // Indian mobile numbers dominate at a Bengaluru show, but the pattern is
  // deliberately loose enough for international cards.
  const phoneMatch = text.match(/(?:\+\d{1,3}[\s-]?)?(?:\d[\s-]?){9,13}\d/);

  const designationHint =
    /manager|director|engineer|head|lead|president|ceo|cto|coo|founder|proprietor|executive|specialist|consultant/i;

  const designation = lines.find((l) => designationHint.test(l));

  // The name is usually the first line that isn't an email, URL, phone or
  // job title — a heuristic, which is exactly why the user reviews it.
  const full_name = lines.find(
    (l) =>
      l.length > 2 &&
      l.length < 40 &&
      !/[@]/.test(l) &&
      !/\d{4,}/.test(l) &&
      !designationHint.test(l) &&
      !/^(https?|www\.)/i.test(l),
  );

  return {
    full_name,
    designation,
    email: emailMatch?.[0]?.toLowerCase(),
    mobile: phoneMatch?.[0]?.replace(/\s+/g, ' ').trim(),
    website: urlMatch?.[1],
    raw_text: text,
  };
}
