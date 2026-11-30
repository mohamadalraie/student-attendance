import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ConfirmImportDto,
  CreateStudentDto,
  ImportPreviewDto,
  StudentCalendarQueryDto,
  UpdateStudentDto,
} from './dto/student.dto';
import { StudentsService } from './students.service';

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  findAll() {
    return this.studentsService.findAllWithStats();
  }

  @Post()
  create(@Body() dto: CreateStudentDto) {
    return this.studentsService.createOne(dto.name);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentsService.updateOne(id, dto.name);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.studentsService.deleteOne(id);
  }

  @Post('import/preview')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  previewImport(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: ImportPreviewDto,
  ) {
    return this.studentsService.previewImport(file, dto.text, dto.skipHeader);
  }

  @Post('import/confirm')
  confirmImport(@Body() dto: ConfirmImportDto) {
    return this.studentsService.confirmImport(dto.names);
  }

  @Get(':id/calendar')
  getCalendar(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: StudentCalendarQueryDto,
  ) {
    return this.studentsService.getStudentCalendar(id, query.year);
  }
}

