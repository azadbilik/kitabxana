'use client';

import { useMemo, type ReactNode } from 'react';
import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';

/** Adds messages to the ones already there: a nested provider on its own would replace them */
export function MoreMessages({ messages, children }: { messages: Record<string, any>; children: ReactNode }) {
  const locale = useLocale();
  const common = useMessages();
  const all = useMemo(() => ({ ...common, ...messages }), [common, messages]);
  return <NextIntlClientProvider locale={locale} messages={all}>{children}</NextIntlClientProvider>;
}
