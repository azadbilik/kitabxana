import Link from 'next/link';
import type { ReactNode } from 'react';
import { isArabicScript, langTag } from '@/lib/verse';
import { scriptAttrs } from '@/lib/script';

export interface Incipit {
  lines: string[];
  /** Language enum of the lines: a translation in the reader's language, or the original */
  lang: string;
}

/** Opening lines of a work, tagged by the script actually present */
export function IncipitLines({ incipit }: { incipit: Incipit }) {
  if (!incipit.lines.length) return null;
  const tag = langTag[incipit.lang] ?? undefined;
  const attrs = (text: string) => {
    const arabic = isArabicScript(text);
    // Some imports are tagged Arabic-script but hold a Latin transliteration; a Latin-script
    // work may open on an Arabic line (a prayer, a quoted verse)
    const lang = arabic
      ? scriptAttrs(text, incipit.lang).lang
      : ['AZ_ARABIC', 'FA', 'AR'].includes(incipit.lang) ? `${tag?.split('-')[0]}-Latn` : tag;
    return { lang, dir: arabic ? ('rtl' as const) : ('ltr' as const) };
  };
  // Lines in two scripts are each tagged and set their own way; otherwise the paragraph is
  const mixed = new Set(incipit.lines.map((line) => isArabicScript(line))).size > 1;
  return (
    <p className="incipit" {...(!mixed && attrs(incipit.lines.join(' ')))}>
      {incipit.lines.map((line, i) => (
        <span key={i} className="incipit-line" {...(mixed && attrs(line))}>{line}</span>
      ))}
    </p>
  );
}

interface Props {
  href: string;
  title: string;
  incipit?: Incipit | null;
  meta?: ReactNode;
  /** The work's original language, for a title in Arabic script */
  originalLang?: string | null;
}

export function WorkCard({ href, title, incipit, meta, originalLang }: Props) {
  return (
    <Link prefetch={false} href={href} className="card-item work-card">
      <span className="work-card-title" {...scriptAttrs(title, originalLang)}>{title}</span>
      {incipit && <IncipitLines incipit={incipit} />}
      {meta && <span className="meta-strip work-card-meta">{meta}</span>}
    </Link>
  );
}
