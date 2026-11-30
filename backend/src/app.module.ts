import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AttendanceModule } from './attendance/attendance.module';
import { CalendarModule } from './calendar/calendar.module';
import { PrismaModule } from './prisma/prisma.module';
import { StudentsModule } from './students/students.module';

@Module({
  imports: [PrismaModule, StudentsModule, AttendanceModule, CalendarModule],
  controllers: [AppController],
})
export class AppModule {}

