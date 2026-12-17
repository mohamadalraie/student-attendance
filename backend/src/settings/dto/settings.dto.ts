import { Type } from 'class-transformer';
import { IsInt, IsString, Matches, Max, Min } from 'class-validator';

export class UpdateSettingsDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'periodStartDate must be YYYY-MM-DD',
  })
  periodStartDate: string;

  @IsInt()
  @Min(1)
  @Max(365)
  @Type(() => Number)
  periodDays: number;
}

export class VerifyPinDto {
  @IsString()
  @Matches(/^\d{4}$/, {
    message: 'رمز الدخول يجب أن يتكون من 4 أرقام',
  })
  pin: string;
}

export class UpdatePinDto {
  @IsString()
  @Matches(/^\d{4}$/, {
    message: 'رمز الدخول الجديد يجب أن يتكون من 4 أرقام',
  })
  newPin: string;
}

