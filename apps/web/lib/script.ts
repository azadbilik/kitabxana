import { isArabicScript, langTag } from './verse';

/**
 * `lang` for text shown as it is in Azerbaijani whatever the page's language is, so it isn't read
 * out by English or Russian rules. Told by its letters: no English title in the library has an
 * ə, ğ, ı or ş. One in ten Azerbaijani titles («Qurd», «Bu gün») has none either and stays unmarked.
 */
export function azAttrs(text: string | null | undefined, originalLang?: string | null): { lang?: string } {
  if (!text || !/[əƏğĞıİşŞ]/.test(text) || /[\u0400-\u04ff]/.test(text)) return {};
  return { lang: originalLang === 'TR' || originalLang === 'OTK' ? langTag[originalLang] : 'az' };
}

/**
 * `lang` and `dir` for a title or line that may be in Arabic script. The language comes from
 * the work's or book's original language (Persian, Arabic, or Azerbaijani in the old alphabet);
 * Arabic-script text of anything else is taken for Persian. Text in the Latin or Cyrillic alphabet
 * is in the page's own language, except an Azerbaijani title on a Russian or English page (most
 * works have no title in those languages): see azAttrs.
 */
export function scriptAttrs(text: string | null | undefined, originalLang?: string | null): { lang?: string; dir?: 'rtl' } {
  if (!isArabicScript(text)) return azAttrs(text, originalLang);
  const lang = originalLang && ['AZ_ARABIC', 'FA', 'AR'].includes(originalLang) ? langTag[originalLang] : 'fa';
  return { lang, dir: 'rtl' };
}

/**
 * `lang` and `dir` for a line of text stored under a Language enum value. Some imports are
 * tagged Arabic-script but hold a Latin transliteration, so the tag follows the script
 * actually present.
 */
export function textAttrs(text: string, language: string): { lang?: string; dir: 'rtl' | 'ltr' } {
  const arabic = isArabicScript(text);
  const tag = langTag[language];
  const lang = !arabic && ['AZ_ARABIC', 'FA', 'AR'].includes(language) ? `${tag.split('-')[0]}-Latn` : tag;
  return { lang, dir: arabic ? 'rtl' : 'ltr' };
}
