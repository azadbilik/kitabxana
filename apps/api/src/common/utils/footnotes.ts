/**
 * A text for excerpts and snippets: without its footnote numbers (`<sup>1</sup>`), which are
 * no part of the sentence and whose tags would otherwise be shown as text.
 */
export function withoutFootnoteMarks(text: string): string {
  return text.replace(/<sup>[^<]*<\/sup>/g, '').replace(/<\/?sup>/g, '');
}
