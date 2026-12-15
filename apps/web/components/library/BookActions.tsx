'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useAccount } from '@/components/account/AccountProvider';
import { setBookStatus, useLoadMarks, useMarks, type BookStatus } from '@/lib/library';
import { api } from '@/lib/api';
import { localePath } from '@/lib/i18n';
import { SaveButton } from './SaveButton';
import { ListPopover } from './ListPopover';
import { BookProgress, bookPlace, type BookPart } from './BookProgress';

export type { BookPart };

const STATUSES: BookStatus[] = ['WANT', 'READING', 'DONE'];

/**
 * A book page's actions: start or continue reading, want / reading / read, save.
 * Server-rendered as for a guest; a signed-in reader's state fills in after load.
 */
export function BookActions({
  collectionId,
  parts: given,
  allPartsOf,
  children,
}: {
  collectionId: string;
  parts: BookPart[];
  /** A book of thousands of parts comes with its first alone: its slug, to load the rest for a signed-in reader */
  allPartsOf?: string;
  /** More buttons for the row, after save and list (the share menu) */
  children?: ReactNode;
}) {
  const t = useTranslations('library');
  const locale = useLocale();
  const { status: account, requireSignIn } = useAccount();
  const marks = useMarks();
  const [all, setAll] = useState<BookPart[] | null>(null);
  useEffect(() => {
    if (!allPartsOf || account !== 'signed-in') return;
    let current = true;
    api.getBookParts(allPartsOf, locale).then((p) => current && setAll(p), () => {});
    return () => {
      current = false;
    };
  }, [allPartsOf, account, locale]);
  const parts = all ?? given;
  useLoadMarks(account === 'signed-in', { collectionIds: [collectionId], workIds: parts.map((p) => p.id) });

  const { book, next, started } = bookPlace(parts, marks, collectionId);

  const choose = (s: BookStatus) =>
    requireSignIn(() => {
      const current = marks.books[collectionId]?.status;
      setBookStatus(collectionId, current === s ? null : s, parts.map((p) => p.id)).catch(() => {});
    });

  return (
    <div className="book-actions">
      {next && (
        <Link prefetch={false} href={localePath(locale, `/works/${next.slug}`)} className="btn btn-primary btn-lg book-start">
          {started && book?.status !== 'DONE' ? (
            <>
              {t('continue')}
              <span className="book-start-part">{next.title}</span>
            </>
          ) : (
            t('start')
          )}
        </Link>
      )}

      <div className="status-switch" role="group" aria-label={t('status_label')}>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={book?.status === s ? 'is-on' : undefined}
            aria-pressed={book?.status === s}
            onClick={() => choose(s)}
          >
            {t(`book_${s}` as any)}
          </button>
        ))}
      </div>

      <SaveButton kind="book" id={collectionId} />
      <ListPopover collectionId={collectionId} />
      {children}

      {/* The button above already names the part to continue with */}
      {(!allPartsOf || all) && <BookProgress collectionId={collectionId} parts={parts} link={false} />}
    </div>
  );
}
