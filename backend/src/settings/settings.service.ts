import { Injectable } from '@nestjs/common';
import { getTodayDateString } from '../common/date.util';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSettingsDto } from './dto/settings.dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings() {
    let settings = await this.prisma.settings.findUnique({ where: { id: 1 } });

    if (!settings) {
      // Default: period starts 39 days ago, 40 days long (so today is last day)
      const today = getTodayDateString();
      const startDate = this.addDays(today, -39);
      settings = await this.prisma.settings.create({
        data: {
          id: 1,
          periodStartDate: startDate,
          periodDays: 40,
        },
      });
    }

    return {
      periodStartDate: settings.periodStartDate,
      periodDays: settings.periodDays,
      periodEndDate: this.addDays(settings.periodStartDate, settings.periodDays - 1),
    };
  }

  async updateSettings(dto: UpdateSettingsDto) {
    const settings = await this.prisma.settings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        periodStartDate: dto.periodStartDate,
        periodDays: dto.periodDays,
      },
      update: {
        periodStartDate: dto.periodStartDate,
        periodDays: dto.periodDays,
      },
    });

    return {
      periodStartDate: settings.periodStartDate,
      periodDays: settings.periodDays,
      periodEndDate: this.addDays(settings.periodStartDate, settings.periodDays - 1),
    };
  }

  /** Add `days` to a YYYY-MM-DD string and return new YYYY-MM-DD */
  addDays(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return dt.toISOString().slice(0, 10);
  }
}

