import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AttendanceService } from './attendance.service';
import {
  BulkAttendanceConfirmDto,
  BulkAttendancePreviewDto,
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

  @Post('bulk/preview')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  previewBulk(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: BulkAttendancePreviewDto,
  ) {
    return this.attendanceService.previewBulkAttendance(
      dto.date,
      file,
      dto.text,
      dto.skipHeader,
    );
  }

  @Post('bulk/confirm')
  confirmBulk(@Body() dto: BulkAttendanceConfirmDto) {
    return this.attendanceService.confirmBulkAttendance(
      dto.date,
      dto.studentIds,
      dto.createMissingNames,
    );
  }
}

