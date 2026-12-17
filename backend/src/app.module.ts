import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AttendanceModule } from './attendance/attendance.module';
import { CalendarModule } from './calendar/calendar.module';
import { PrismaModule } from './prisma/prisma.module';
import { PinAuthGuard } from './settings/auth.guard';
import { SettingsModule } from './settings/settings.module';
import { StatsModule } from './stats/stats.module';
import { StudentsModule } from './students/students.module';

@Module({
  imports: [PrismaModule, SettingsModule, StudentsModule, AttendanceModule, CalendarModule, StatsModule],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: PinAuthGuard,
    },
  ],
})
export class AppModule {}

