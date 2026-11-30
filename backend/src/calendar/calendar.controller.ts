import { Controller, Get, Param, Query } from '@nestjs/common';
import { CalendarService } from './calendar.service';
import { MonthQueryDto, YearQueryDto } from './dto/calendar.dto';

@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get('month')
  getMonth(@Query() query: MonthQueryDto) {
    return this.calendarService.getMonthCalendar(query.year, query.month);
  }

  @Get('year')
  getYear(@Query() query: YearQueryDto) {
    return this.calendarService.getYearCalendar(query.year);
  }

  @Get('day/:date')
  getDay(@Param('date') date: string) {
    return this.calendarService.getDayDetails(date);
  }
}

