import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiExcludeController } from '@nestjs/swagger';
import { DonationStatus, Prisma, UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { paginatedResult, paginationArgs } from '../common/utils/pagination';
import { PrismaService } from '../prisma/prisma.service';

const STATUSES = Object.values(DonationStatus) as string[];

/**
 * Editors read each donated text before it can go into a corpus release: accept it, or
 * reject it with a note (personal details left in, not the donor's own words, spam).
 * The donor's email is shown here so the editor can write back; it is never exported.
 */
@ApiExcludeController()
@Controller('admin/donations')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.EDITOR, UserRole.SUPERADMIN)
export class DonationsAdminController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
  ) {
    const args = paginationArgs({ page, limit });
    const where: Prisma.TextDonationWhereInput =
      status && STATUSES.includes(status) ? { status: status as DonationStatus } : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.textDonation.findMany({
        where,
        skip: args.skip,
        take: args.take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.textDonation.count({ where }),
    ]);
    return paginatedResult(data, total, args.page, args.limit);
  }

  @Patch(':id')
  review(
    @Param('id') id: string,
    @Body('status') status?: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    if (!status || !STATUSES.includes(status)) throw new BadRequestException('status');
    const note = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 2000) : '';
    if (status === DonationStatus.REJECTED && !note) throw new BadRequestException('reviewNote');
    return this.prisma.textDonation.update({
      where: { id },
      data: { status: status as DonationStatus, reviewNote: note || null },
    });
  }
}
