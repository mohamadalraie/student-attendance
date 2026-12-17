import {
  BulkAttendanceConfirmResponse,
  BulkAttendancePreviewResponse,
  ConfirmImportResponse,
  DayDetailsResponse,
  ImportPreviewResponse,
  MonthCalendarResponse,
  PeriodStatsResponse,
  SettingsResponse,
  StudentCalendarResponse,
  StudentsListResponse,
  TodayAttendanceResponse,
  YearCalendarResponse,
} from '../types';

export class ApiError extends Error {
  status: number;
  code?: string;
  today?: string;

  constructor(
    message: string,
    status: number,
    code?: string,
    today?: string,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.today = today;
  }
}

const AUTH_TOKEN_KEY = 'attendance_pin_token';
let onUnauthorizedCallback: (() => void) | null = null;

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function onUnauthorized(cb: () => void) {
  onUnauthorizedCallback = cb;
  return () => {
    if (onUnauthorizedCallback === cb) {
      onUnauthorizedCallback = null;
    }
  };
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/')) {
      setAuthToken(null);
      onUnauthorizedCallback?.();
    }
    const rawMsg = data?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join('، ')
      : typeof rawMsg === 'string'
        ? rawMsg
        : 'حدث خطأ أثناء الاتصال بالخادم';
    throw new ApiError(msg, res.status, data?.code, data?.today);
  }

  return data as T;
}

export const api = {
  getTodayAttendance(): Promise<TodayAttendanceResponse> {
    return request('/api/attendance/today');
  },

  markPresentToday(studentId: number, expectedDate?: string) {
    return request<{
      date: string;
      student: {
        id: number;
        name: string;
        totalAttendance: number;
        markedAt: string;
      };
    }>('/api/attendance/today/mark', {
      method: 'POST',
      body: JSON.stringify({ studentId, expectedDate }),
    });
  },

  unmarkPresentToday(studentId: number, expectedDate?: string) {
    const params = expectedDate
      ? `?expectedDate=${encodeURIComponent(expectedDate)}`
      : '';
    return request<{
      date: string;
      student: {
        id: number;
        name: string;
        totalAttendance: number;
        markedAt: null;
      };
    }>(`/api/attendance/today/mark/${studentId}${params}`, {
      method: 'DELETE',
    });
  },

  getMonthCalendar(year: number, month: number): Promise<MonthCalendarResponse> {
    return request(`/api/calendar/month?year=${year}&month=${month}`);
  },

  getYearCalendar(year: number): Promise<YearCalendarResponse> {
    return request(`/api/calendar/year?year=${year}`);
  },

  getDayDetails(date: string): Promise<DayDetailsResponse> {
    return request(`/api/calendar/day/${encodeURIComponent(date)}`);
  },

  getStudents(): Promise<StudentsListResponse> {
    return request('/api/students');
  },

  createStudent(name: string) {
    return request('/api/students', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  updateStudent(id: number, name: string) {
    return request(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
  },

  deleteStudent(id: number) {
    return request(`/api/students/${id}`, {
      method: 'DELETE',
    });
  },

  previewImport(params: {
    file?: File;
    text?: string;
    skipHeader?: boolean;
  }): Promise<ImportPreviewResponse> {
    if (params.file) {
      const formData = new FormData();
      formData.append('file', params.file);
      if (params.skipHeader !== undefined) {
        formData.append('skipHeader', String(params.skipHeader));
      }
      return request('/api/students/import/preview', {
        method: 'POST',
        body: formData,
      });
    }

    return request('/api/students/import/preview', {
      method: 'POST',
      body: JSON.stringify({
        text: params.text ?? '',
        skipHeader: params.skipHeader,
      }),
    });
  },

  confirmImport(names: string[]): Promise<ConfirmImportResponse> {
    return request('/api/students/import/confirm', {
      method: 'POST',
      body: JSON.stringify({ names }),
    });
  },

  getStudentCalendar(
    id: number,
    year?: number,
  ): Promise<StudentCalendarResponse> {
    const query = year ? `?year=${year}` : '';
    return request(`/api/students/${id}/calendar${query}`);
  },

  getPeriodStats(): Promise<PeriodStatsResponse> {
    return request('/api/stats/period');
  },

  getSettings(): Promise<SettingsResponse> {
    return request('/api/settings');
  },

  updateSettings(data: { periodStartDate: string; periodDays: number }): Promise<SettingsResponse> {
    return request('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  previewBulkAttendance(params: {
    date: string;
    file?: File;
    text?: string;
    skipHeader?: boolean;
  }): Promise<BulkAttendancePreviewResponse> {
    if (params.file) {
      const formData = new FormData();
      formData.append('date', params.date);
      formData.append('file', params.file);
      if (params.skipHeader !== undefined) {
        formData.append('skipHeader', String(params.skipHeader));
      }
      return request('/api/attendance/bulk/preview', {
        method: 'POST',
        body: formData,
      });
    }

    return request('/api/attendance/bulk/preview', {
      method: 'POST',
      body: JSON.stringify({
        date: params.date,
        text: params.text ?? '',
        skipHeader: params.skipHeader,
      }),
    });
  },

  confirmBulkAttendance(params: {
    date: string;
    studentIds: number[];
    createMissingNames?: string[];
  }): Promise<BulkAttendanceConfirmResponse> {
    return request('/api/attendance/bulk/confirm', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async verifyPin(pin: string): Promise<{ ok: boolean; token: string }> {
    const res = await request<{ ok: boolean; token: string }>('/api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  checkAuthStatus(): Promise<{ authenticated: boolean }> {
    return request('/api/auth/status');
  },

  updatePin(newPin: string): Promise<{ ok: boolean; message: string }> {
    return request('/api/settings/pin', {
      method: 'PATCH',
      body: JSON.stringify({ newPin }),
    });
  },
};

