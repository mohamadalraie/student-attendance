import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { PinAuthGuard } from './auth.guard';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

@Global()
@Module({
  controllers: [SettingsController, AuthController],
  providers: [SettingsService, PinAuthGuard],
  exports: [SettingsService, PinAuthGuard],
})
export class SettingsModule {}

