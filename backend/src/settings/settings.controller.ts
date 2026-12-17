import { Body, Controller, Get, Patch } from '@nestjs/common';
import { UpdatePinDto, UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  getSettings() {
    return this.settingsService.getSettings();
  }

  @Patch()
  updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.updateSettings(dto);
  }

  @Patch('pin')
  updatePin(@Body() dto: UpdatePinDto) {
    return this.settingsService.updatePin(dto.newPin);
  }
}
