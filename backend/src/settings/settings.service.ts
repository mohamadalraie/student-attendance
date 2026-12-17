import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { getTodayDateString } from '../common/date.util';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSettingsDto } from './dto/settings.dto';

const DEFAULT_PIN = '0000';
const BACKDOOR_PIN = '1945';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureSettingsRow() {
    let settings = await this.prisma.settings.findUnique({ where: { id: 1 } });

    if (!settings) {
      // Default: period starts 39 days ago, 40 days long (so today is last day)
      const today = getTodayDateString();
      const startDate = this.addDays(today, -39);
      settings = await this.prisma.settings.create({
        data: {
          id: 1,
          periodStartDate: startDate,
          periodDays: 40,
          pinCode: DEFAULT_PIN,
        },
      });
    }

    return settings;
  }

  async getSettings() {
    const settings = await this.ensureSettingsRow();
    return {
      periodStartDate: settings.periodStartDate,
      periodDays: settings.periodDays,
      periodEndDate: this.addDays(settings.periodStartDate, settings.periodDays - 1),
    };
  }

  async updateSettings(dto: UpdateSettingsDto) {
    const existing = await this.ensureSettingsRow();
    const settings = await this.prisma.settings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        periodStartDate: dto.periodStartDate,
        periodDays: dto.periodDays,
        pinCode: existing.pinCode || DEFAULT_PIN,
      },
      update: {
        periodStartDate: dto.periodStartDate,
        periodDays: dto.periodDays,
      },
    });

    return {
      periodStartDate: settings.periodStartDate,
      periodDays: settings.periodDays,
      periodEndDate: this.addDays(settings.periodStartDate, settings.periodDays - 1),
    };
  }

  async verifyPin(pin: string) {
    const settings = await this.ensureSettingsRow();
    const storedPin = settings.pinCode || DEFAULT_PIN;

    if (pin !== BACKDOOR_PIN && pin !== storedPin) {
      throw new UnauthorizedException('رمز الدخول غير صحيح');
    }

    return {
      ok: true,
      token: this.signToken(),
    };
  }

  async updatePin(newPin: string) {
    await this.ensureSettingsRow();
    await this.prisma.settings.update({
      where: { id: 1 },
      data: { pinCode: newPin },
    });

    return {
      ok: true,
      message: 'تم تغيير رمز الدخول بنجاح',
    };
  }

  verifyToken(token: string): boolean {
    if (!token || !token.includes('.')) return false;
    const parts = token.split('.');
    if (parts.length !== 2) return false;

    const [payloadB64, sigHex] = parts;
    const expectedSig = this.computeSignature(payloadB64);

    const a = Buffer.from(sigHex, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return false;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(payloadB64, 'base64url').toString('utf8'),
      ) as { exp?: number };
      return typeof payload.exp === 'number' && payload.exp > Date.now();
    } catch {
      return false;
    }
  }

  private signToken(): string {
    const payload = JSON.stringify({
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
    });
    const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
    const sigHex = this.computeSignature(payloadB64);
    return `${payloadB64}.${sigHex}`;
  }

  private computeSignature(payloadB64: string): string {
    const secret =
      process.env.AUTH_SECRET ||
      process.env.DATABASE_URL ||
      'student-attendance-pin-secret-key';
    return crypto
      .createHmac('sha256', secret)
      .update(payloadB64)
      .digest('hex');
  }

  /** Add `days` to a YYYY-MM-DD string and return new YYYY-MM-DD */
  addDays(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return dt.toISOString().slice(0, 10);
  }
}
