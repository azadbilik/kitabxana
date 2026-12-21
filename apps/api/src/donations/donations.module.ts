import { Module } from '@nestjs/common';
import { DonationsAdminController } from './donations-admin.controller';
import { DonationsController } from './donations.controller';

@Module({ controllers: [DonationsController, DonationsAdminController] })
export class DonationsModule {}
