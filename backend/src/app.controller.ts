import { Controller, Get } from '@nestjs/common';
import { getConfiguredTimezone, getTodayDateString } from './common/date.util';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      today: getTodayDateString(),
      timezone: getConfiguredTimezone(),
      serverTimestamp: new Date().toISOString(),
    };
  }
}

