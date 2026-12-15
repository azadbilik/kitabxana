import type { ReactNode } from 'react';
import { getMessages } from 'next-intl/server';
import { PAGE_MESSAGES, pickMessages } from '@/lib/client-messages';
import { MoreMessages } from './MoreMessages';

/** Interface texts for the browser components inside, beyond the ones every page has */
export async function PageMessages({ of, children }: { of: keyof typeof PAGE_MESSAGES; children: ReactNode }) {
  return <MoreMessages messages={pickMessages(await getMessages(), PAGE_MESSAGES[of])}>{children}</MoreMessages>;
}
