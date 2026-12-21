import { Body, Controller, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { ClientIpThrottlerGuard } from '../common/guards/client-ip-throttler.guard';
import { PrismaService } from '../prisma/prisma.service';
import { parseDonation } from './donation';

/**
 * The text donation form on azadbilik.org/bagisla posts here as a plain HTML form (no script,
 * no CORS), and the answer is a 303 back to that page: `?sent=<id>` or `?error=<reason>`.
 * The page to go back to is fixed (DONATIONS_RETURN_URL), never taken from the request.
 */
@ApiExcludeController()
@Controller('donations')
@UseGuards(ClientIpThrottlerGuard)
export class DonationsController {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private back(res: Response, query: Record<string, string>) {
    const url = new URL(this.config.get<string>('DONATIONS_RETURN_URL') ?? 'https://azadbilik.org/bagisla/');
    const lang = query.lang;
    delete query.lang;
    if (lang === 'ru' || lang === 'en') url.searchParams.set('lang', lang);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    res.redirect(303, url.toString());
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @Post()
  @HttpCode(303)
  async create(@Body() body: Record<string, unknown>, @Res() res: Response) {
    const lang = typeof body.lang === 'string' ? body.lang : 'az';
    // Honeypot: hidden in the form, so only bots fill it. They are told it worked
    if (typeof body.website === 'string' && body.website) return this.back(res, { lang, sent: 'ok' });
    const donation = parseDonation(body ?? {});
    if (typeof donation === 'string') return this.back(res, { lang, error: donation });
    const row = await this.prisma.textDonation.create({ data: donation, select: { id: true } });
    return this.back(res, { lang, sent: row.id });
  }
}
