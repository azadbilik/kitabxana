/**
 * Reading the donation form (azadbilik.org/bagisla). The form posts plain
 * application/x-www-form-urlencoded fields, so every value arrives as a string, or not at all.
 */

/** Date of the consent text on the form. Bump it, and the form's hidden `consent_version`, when that text changes */
export const CONSENT_VERSION = '2026-12-21';

export const KINDS = ['letter', 'essay', 'story', 'diary', 'poem', 'memoir', 'message', 'other'] as const;
export const SCRIPTS = ['LATIN', 'CYRILLIC', 'ARABIC'] as const;

export const MIN_WORDS = 30;
export const MAX_CHARS = 50_000;

/** The boxes the donor must tick: own words, public domain, no one's private details, age */
export const CONSENTS = ['consent_own', 'consent_cc0', 'consent_private', 'consent_age'] as const;

export interface Donation {
  text: string;
  title: string | null;
  kind: string;
  script: string;
  region: string | null;
  yearWritten: number | null;
  email: string | null;
  consentVersion: string;
}

export type DonationError = 'text' | 'consent' | 'version' | 'fields';

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const optional = (v: unknown, max: number) => {
  const s = str(v).trim();
  return s ? s.slice(0, max) : null;
};

export function parseDonation(body: Record<string, unknown>, now = new Date()): Donation | DonationError {
  if (CONSENTS.some((c) => !str(body[c]))) return 'consent';
  if (str(body.consent_version) !== CONSENT_VERSION) return 'version';

  const text = str(body.text).replace(/\r\n?/g, '\n').trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < MIN_WORDS || text.length > MAX_CHARS) return 'text';

  const kind = str(body.kind);
  const script = str(body.script) || 'LATIN';
  if (!(KINDS as readonly string[]).includes(kind) || !(SCRIPTS as readonly string[]).includes(script)) return 'fields';

  let yearWritten: number | null = null;
  if (str(body.year).trim()) {
    yearWritten = Number(str(body.year));
    if (!Number.isInteger(yearWritten) || yearWritten < 1900 || yearWritten > now.getFullYear()) return 'fields';
  }

  const email = optional(body.email, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'fields';

  return {
    text,
    title: optional(body.title, 200),
    kind,
    script,
    region: optional(body.region, 200),
    yearWritten,
    email,
    consentVersion: CONSENT_VERSION,
  };
}
