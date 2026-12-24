/**
 * Titles that name a kind of writing, not a book: «Şeirlər» alone heads 235 books, so a shelf
 * of them reads as one word repeated. A cover with such a title is stamped the other way
 * round: the author large, the title as the small line.
 *
 * Derived from the database on 2026-11-18: titles of published books (collections with a
 * published work) shared by at least three authors in Azerbaijani, or by at least two in the
 * Russian and English titles (far fewer books carry those). Titles that are works in their
 * own right though several poets wrote one (Leyli və Məcnun, Vətən) were left out by hand.
 * To refresh: SELECT "titleAz", count(DISTINCT "authorId") FROM "Collection" c WHERE status =
 * 'PUBLISHED' AND EXISTS (a published work in it) GROUP BY 1 HAVING count(DISTINCT "authorId") >= 3.
 */
export const GENERIC_TITLES = new Set(
  [
    // az
    'Şeirlər', 'Qəzəllər', 'Qoşmalar', 'Gəraylılar', 'Müxəmməslər', 'Təcnislər', 'Deyişmələr', 'Divanilər',
    'Hekayələr', 'Məqalələr', 'Rübailər', 'Cığalı təcnislər', 'Bayatılar', 'Poemalar', '«El şairləri»ndən',
    'Əsərlər', 'Dastanlar', 'Müxtəlif şeirlər', 'Qitələr', 'Məktublar', 'Qəsidələr', 'Məsnəvilər',
    'Bağlamalar', 'Divan', 'Növhələr', 'Felyetonlar', 'Müsəddəslər', 'Pyeslər', 'Müstəzadlar',
    'Dodaqdəyməz təcnislər', 'Digər şeirlər', 'Digər', 'Təmsillər', 'Tərcibəndlər', 'Mənzum hekayələr',
    'Mürəbbelər', 'Satirik şeirlər', 'Povestlər', 'Xatirələr', 'Romanlar', 'Poema',
    'Fars dilində divan: qəzəllər', 'Fars dilində divan: qəsidələr',
    // ru
    'Газели', 'Диван', 'Рубаи', 'Маснави', 'Мафрады', 'Тарджибанды', 'Другие стихотворения',
    'Отдельные стихотворения', 'Кыты', 'Касыды', 'Персидский диван: газели', 'Персидский диван: касыды',
    // en
    'Ghazals', 'Rubais', 'Masnavis', 'Qasidas', "Qit'as", 'Tarji-bands', 'Miscellaneous Poems', 'Mufrads',
    'Other Poems', 'Persian Divan: Ghazals', 'Persian Divan: Qasidas',
  ].map((t) => t.toLocaleLowerCase('az')),
);

/**
 * A book that is one poet's pages of an anthology is titled after the anthology («…»ndan,
 * "from «…»"): every poet in it gets the same title (46 books for one Karabakh anthology),
 * so it is as generic as «Şeirlər».
 */
export const EXCERPT_TITLE = /^«[^»]+»n?d[aə]n$/u;

export function isGenericTitle(title: string): boolean {
  const t = title.trim();
  return EXCERPT_TITLE.test(t) || GENERIC_TITLES.has(t.toLocaleLowerCase('az'));
}
