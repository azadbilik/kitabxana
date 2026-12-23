import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ScansService } from './scans.service';

describe('ScansService.keyOf', () => {
  it.each([
    ['anl-8283-t188', 'anl-8283'],
    ['anl-8283', 'anl-8283'],
    ['halle-32329-t4', 'halle-32329'],
    ['kxn-500-t12', 'kxn-500'],
    ['kxn-877-t1-9', 'kxn-877'],
    ['preslib-pvuC24cI-t1', 'preslib-pvuC24cI'],
    ['preslib-pvuC24cI-q-t2', 'preslib-pvuC24cI'],
    ['turuz-1474-1-t5', 'turuz-1474-1'],
    ['turuz-nebi-xezri-1-t3-2', 'turuz-nebi-xezri-1'],
    ['turuz-zelimxan-yaqub-eserleri-11-t9', 'turuz-zelimxan-yaqub-eserleri-11'],
    ['haf-311-behcetur-ruh-2', 'haf-311'],
  ])('%s → %s', (sourceId, key) => expect(ScansService.keyOf(sourceId)).toBe(key));

  it.each(['ganjoor-116713', 'wikisource-foo', null, 'kxn-abc-t1'])('%s has no scan', (sourceId) =>
    expect(ScansService.keyOf(sourceId)).toBeNull(),
  );
});

describe('ScansService.keyOfNote', () => {
  it('names a Foundation PDF by its number', () =>
    expect(ScansService.keyOfNote('https://heydar-aliyev-foundation.org/uploads/pdf_library/310.pdf#page=101')).toBe('haf-310'));
  it.each(['https://ganjoor.net/keikavus/ghaboosname/sh1', null])('%s names none', (note) =>
    expect(ScansService.keyOfNote(note)).toBeNull());
});

describe('ScansService.forWork', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scans-'));
  fs.writeFileSync(path.join(dir, 'kxn-500.pdf'), '%PDF-1.4');
  fs.writeFileSync(path.join(dir, 'haf-310.pdf'), '%PDF-1.4');
  fs.writeFileSync(path.join(dir, 'anl-10222.pdf'), '%PDF-1.4');
  const config = { get: (k: string) => (k === 'SCANS_DIR' ? dir : undefined) } as any;
  // No page marks in the database: the layout is empty, the page comes from the source link
  const prisma = { $queryRaw: async () => [] } as any;
  const scans = new ScansService(config, prisma);

  it("opens a kitabxana.net book at the work's #page", async () => {
    const scan = await scans.forWork({
      sourceId: 'kxn-500-t12',
      sourceNote: 'https://www.kitabxana.net/files/books/file/1255959503.pdf#page=42',
    });
    expect(scan).toMatchObject({ key: 'kxn-500', page: 42 });
  });

  it("offers the book a translation was typed from, at the translation's page", async () => {
    const scan = await scans.forWork({
      id: 'w1',
      sourceId: 'ganjoor-keikavus-1',
      sourceNote: 'https://ganjoor.net/keikavus/ghaboosname/sh1',
      translations: [{ sourceNote: 'https://heydar-aliyev-foundation.org/uploads/pdf_library/310.pdf#page=101' }],
    });
    expect(scan).toMatchObject({ key: 'haf-310', page: 101 });
  });

  it("prefers the book of the work's own text", async () => {
    const scan = await scans.forWork({
      sourceId: 'kxn-500-t1',
      sourceNote: 'https://www.kitabxana.net/files/books/file/1255959503.pdf#page=7',
      translations: [{ sourceNote: 'https://heydar-aliyev-foundation.org/uploads/pdf_library/310.pdf#page=101' }],
    });
    expect(scan).toMatchObject({ key: 'kxn-500', page: 7 });
  });

  it("offers a reprinted work's first printing, at its page", async () => {
    const scan = await scans.forWork({
      sourceId: 'archive-kss1-mahsati-t65',
      sourceNote: 'https://archive.org/details/AzrbaycanKlassikDbiyyatyndanSenmSlrICild',
      translations: [{ sourceNote: 'https://archive.org/details/AzrbaycanKlassikDbiyyatyndanSenmSlrICild' }],
    });
    expect(scan).toMatchObject({ key: 'anl-10222', page: 32 });
  });

  it('opens works from the Ganjoor and Lider imports at their 1957 page too', async () => {
    expect(await scans.forWork({ sourceId: 'ganjoor-133794', sourceNote: 'https://ganjoor.net/mahasti/robaee/sh1' }))
      .toMatchObject({ key: 'anl-10222', page: 9 });
    expect(await scans.forWork({ sourceId: 'lider2004-mahsati-p101-24', sourceNote: null }))
      .toMatchObject({ key: 'anl-10222', page: 18 });
  });

  it('offers nothing without the file', async () => {
    expect(await scans.forWork({ sourceId: 'kxn-501-t1', sourceNote: null })).toBeNull();
    expect(
      await scans.forWork({
        sourceId: 'ganjoor-1',
        sourceNote: null,
        translations: [{ sourceNote: 'https://heydar-aliyev-foundation.org/uploads/pdf_library/276.pdf' }],
      }),
    ).toBeNull();
  });
});
