import { describe, expect, it } from 'vitest';
import { CONSENT_VERSION, parseDonation } from './donation';

const words = (n: number) => Array.from({ length: n }, (_, i) => `söz${i}`).join(' ');
const valid = {
  text: words(40),
  kind: 'letter',
  script: 'LATIN',
  consent_own: 'on',
  consent_cc0: 'on',
  consent_private: 'on',
  consent_age: 'on',
  consent_version: CONSENT_VERSION,
};

describe('parseDonation', () => {
  it('takes a complete form', () => {
    const d = parseDonation({ ...valid, title: ' Nənəmə məktub ', region: 'Şəki', year: '1998', email: 'a@b.az' });
    expect(d).toMatchObject({ kind: 'letter', title: 'Nənəmə məktub', region: 'Şəki', yearWritten: 1998, email: 'a@b.az' });
  });

  it('keeps optional fields null when empty', () => {
    expect(parseDonation({ ...valid, title: '  ', year: '' })).toMatchObject({ title: null, yearWritten: null, email: null, region: null });
  });

  it('needs every consent box', () => {
    for (const box of ['consent_own', 'consent_cc0', 'consent_private', 'consent_age']) {
      expect(parseDonation({ ...valid, [box]: undefined })).toBe('consent');
    }
  });

  it('refuses a form agreed under another consent text', () => {
    expect(parseDonation({ ...valid, consent_version: '2025-01-01' })).toBe('version');
  });

  it('needs at least 30 words and at most 50,000 characters', () => {
    expect(parseDonation({ ...valid, text: words(10) })).toBe('text');
    expect(parseDonation({ ...valid, text: 'a '.repeat(30_000) })).toBe('text');
  });

  it('refuses an unknown kind, script, year or a malformed email', () => {
    expect(parseDonation({ ...valid, kind: 'spam' })).toBe('fields');
    expect(parseDonation({ ...valid, script: 'GREEK' })).toBe('fields');
    expect(parseDonation({ ...valid, year: '3000' })).toBe('fields');
    expect(parseDonation({ ...valid, email: 'not an email' })).toBe('fields');
  });

  it('normalises line endings', () => {
    const d = parseDonation({ ...valid, text: `${words(20)}\r\n\r\n${words(20)}` });
    expect(typeof d === 'object' && d.text.includes('\r')).toBe(false);
  });
});
