import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateStudentDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم الطالب مطلوب' })
  @MaxLength(255, { message: 'الاسم طويل جداً' })
  name!: string;
}

export class UpdateStudentDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم الطالب مطلوب' })
  @MaxLength(255, { message: 'الاسم طويل جداً' })
  name!: string;
}

export class ImportPreviewDto {
  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return value.toLowerCase() === 'true';
    return Boolean(value);
  })
  @IsBoolean()
  skipHeader?: boolean;
}

export class ConfirmImportDto {
  @IsArray()
  @ArrayMaxSize(10000)
  @IsString({ each: true })
  names!: string[];
}

export class StudentCalendarQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}