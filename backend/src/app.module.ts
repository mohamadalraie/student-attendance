import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AttendanceModule } from './attendance/attendance.module';
import { CalendarModule } from './calendar/calendar.module';
import { PrismaModule } from './prisma/prisma.module';
import { SettingsModule } from './settings/settings.module';
import { StatsModule } from './stats/stats.module';
import { StudentsModule } from './students/students.module';

@Module({
  imports: [PrismaModule, SettingsModule, StudentsModule, AttendanceModule, CalendarModule, StatsModule],
  controllers: [AppController],
})
export class AppModule {}

