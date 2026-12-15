/**
 * Which interface texts are sent to the browser. Components that run on the server read the
 * whole message file; those that run in the browser get only what is listed here, since
 * every page carries it: the common ones from the layout, the rest from the page that needs
 * them (`<PageMessages>`). `client-messages.spec.ts` fails when a component asks for a
 * namespace no list has.
 */
export const COMMON_MESSAGES = ['nav', 'skin', 'theme', 'account', 'library', 'lists', 'share', 'gallery', 'error'] as const;

export const PAGE_MESSAGES = {
  reading: ['reading', 'contribute.options'],
  options: ['contribute.options'],
  tree: ['tree', 'authors'],
  a11y: ['a11y'],
  settings: ['settings'],
  contribute: ['contribute'],
  search: ['search', 'reading', 'contribute.options'],
} as const;

type Tree = Record<string, any>;

/** The named namespaces (a dot goes one level down) of a message file, in its own shape */
export function pickMessages(messages: Tree, names: readonly string[]): Tree {
  const out: Tree = {};
  for (const name of names) {
    const [top, sub] = name.split('.');
    if (!sub) out[top] = messages[top];
    else out[top] = { ...out[top], [sub]: messages[top][sub] };
  }
  return out;
}
