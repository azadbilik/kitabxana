import { describe, expect, it } from 'vitest';
import { runtimeDatabaseUrl } from './prisma.service';

describe('runtimeDatabaseUrl', () => {
  it('adds a lock timeout and a connection limit, and leaves the rest of the address as it is', () => {
    expect(runtimeDatabaseUrl('postgresql://u:p%40ss@db:5432/irs?schema=public')).toBe(
      'postgresql://u:p%40ss@db:5432/irs?schema=public&options=-c%20lock_timeout%3D3000&connection_limit=10',
    );
    expect(runtimeDatabaseUrl('postgresql://u@db/irs')).toBe('postgresql://u@db/irs?options=-c%20lock_timeout%3D3000&connection_limit=10');
  });
  it('keeps what the address already sets', () => {
    const own = 'postgresql://u@db/irs?connection_limit=3&options=-c%20lock_timeout%3D9';
    expect(runtimeDatabaseUrl(own)).toBe(own);
  });
});
