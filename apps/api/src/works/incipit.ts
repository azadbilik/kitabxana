import { withoutFootnoteMarks } from '../common/utils/footnotes';

/** How much of a text is read for its opening lines: a works list must not load whole novels */
export const HEAD_CHARS = 2000;
/** Cards show a line on one row, cut by its width; a prose "line" is a paragraph of any length */
const LINE_CHARS = 240;

/**
 * Opening lines of a poem, as plain text: emphasis marks (`**Title.** Text`) and the backslashes
 * of escaped ones (`1\.`) go. Some imports put a blank line after every verse, so blanks are skipped.
 */
export function excerpt(body: string, max = 4) {
  return withoutFootnoteMarks(body)
    .split('\n')
    .map((line) =>
      line
        .replace(/^[#>*\s-]+/, '')
        .replace(/\\(?=[^\p{L}\p{N}\s])/gu, '')
        .replace(/\*/g, '')
        .trim(),
    )
    .filter(Boolean)
    .slice(0, max);
}

function shorten(line: string) {
  if (line.length <= LINE_CHARS) return line;
  const cut = line.slice(0, LINE_CHARS);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), LINE_CHARS / 2)).trimEnd()}…`;
}

/**
 * The first two lines of a text, long ones shortened, from its head (`cut`: the text goes on
 * past it). Null when the head doesn't reach far enough to tell them: the whole text is needed.
 */
export function incipitLines(head: string, cut: boolean): string[] | null {
  const lines = excerpt(head, 3);
  const sure = !cut || lines.length > 2 || (lines.length === 2 && lines[1].length > LINE_CHARS);
  return sure ? lines.slice(0, 2).map(shorten) : null;
}
