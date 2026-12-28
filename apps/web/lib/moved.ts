import { localePath, splitLocale } from './i18n';

/**
 * Author pages and books whose address changed because two entries were one person. Works
 * keep their old slugs in `previousSlugs`; authors and collections have no such field, so a
 * merge adds its lines here: the old path → where its texts are now.
 */
export const MOVED: Record<string, string> = {
  // «Qasım» of «El şairləri» vol. 1 is Şirvanlı Molla Qasım
  '/authors/qasim-el-sairi': '/authors/sirvanli-molla-qasim',
  '/collections/qasim-el-sairi-seirler': '/collections/sirvanli-molla-qasim-seirler',
  '/authors/mirze-sadiq-piran': '/authors/mirze-sadiq-imanxan-oglu',
  '/collections/mirze-sadiq-piran-seirler': '/collections/mirze-sadiq-imanxan-oglu-tezkireyi-nevvab',
  '/authors/molla-aga-bixud': '/authors/aga-haci-molla-tagizade',
  '/collections/molla-aga-bixud-riyazul-asiqin': '/collections/aga-haci-molla-tagizade-riyazul-asiqin',
};

/** Where a moved author or book lives now, in the same language; null when the path isn't one */
export function movedPath(pathname: string): string | null {
  const { locale, path } = splitLocale(pathname);
  const old = path.replace(/\/+$/, '');
  return Object.hasOwn(MOVED, old) ? localePath(locale, MOVED[old]) : null;
}
