import { Module } from '@nestjs/common';
import { DonationsController } from './donations.controller';

@Module({ controllers: [DonationsController] })
export class DonationsModule {}
