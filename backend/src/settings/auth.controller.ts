import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { VerifyPinDto } from './dto/settings.dto';
import { Public } from './public.decorator';
import { SettingsService } from './settings.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Post('verify')
  verifyPin(@Body() dto: VerifyPinDto) {
    return this.settingsService.verifyPin(dto.pin);
  }

  @Public()
  @Get('status')
  getStatus(@Headers('authorization') authHeader?: string) {
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    return {
      authenticated: Boolean(token && this.settingsService.verifyToken(token)),
    };
  }
}

