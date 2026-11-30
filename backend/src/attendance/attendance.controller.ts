import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import {
  MarkAttendanceDto,
  UnmarkAttendanceQueryDto,
} from './dto/attendance.dto';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('today')
  getToday() {
    return this.attendanceService.getTodayAttendance();
  }

  @Post('today/mark')
  markPresent(@Body() dto: MarkAttendanceDto) {
    return this.attendanceService.markPresentToday(
      dto.studentId,
      dto.expectedDate,
    );
  }

  @Delete('today/mark/:studentId')
  unmarkPresent(
    @Param('studentId', ParseIntPipe) studentId: number,
    @Query() query: UnmarkAttendanceQueryDto,
  ) {
    return this.attendanceService.unmarkPresentToday(
      studentId,
      query.expectedDate,
    );
  }
}

