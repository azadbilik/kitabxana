import { Injectable, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * The database address for the running API (migrations use the plain one):
 * - a statement waits for another's lock 3 s at most. While scripts/sync-tunnel-db.sh rewrites
 *   the works, a reader's saved place waits on the work's row; each wait held a connection
 *   for up to a minute, and a few of them left none for the pages;
 * - ten connections instead of Prisma's five on two processors.
 * What the address already sets is kept.
 */
export function runtimeDatabaseUrl(address: string): string {
  const url = new URL(address);
  const extra: string[] = [];
  if (!url.searchParams.has('options')) extra.push(`options=${encodeURIComponent('-c lock_timeout=3000')}`);
  if (!url.searchParams.has('connection_limit')) extra.push('connection_limit=10');
  return extra.length ? `${address}${url.search ? '&' : '?'}${extra.join('&')}` : address;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnApplicationShutdown {
  constructor() {
    super(process.env.DATABASE_URL ? { datasourceUrl: runtimeDatabaseUrl(process.env.DATABASE_URL) } : undefined);
  }

  async onModuleInit() {
    await this.$connect();
  }

  // Not onModuleDestroy: that runs while the last requests are still being answered
  async onApplicationShutdown() {
    await this.$disconnect();
  }
}
