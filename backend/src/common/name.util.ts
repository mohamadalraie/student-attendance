export function cleanStudentName(raw: string): string {
  return raw
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeArabicSearch(text: string): string {
  return cleanStudentName(text)
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '');
}

const COMMON_HEADER_WORDS = new Set([
  'الاسم',
  'اسم الطالب',
  'اسم',
  'اسماء الطلاب',
  'الطلاب',
  'الطالب',
  'الاسم الكامل',
  'الاسم الثلاثي',
  'name',
  'full name',
  'student',
  'student name',
  'students',
  'names',
  '#',
  'م',
  'ت',
  'id',
  'no',
]);

export function looksLikeHeader(text: string): boolean {
  const normalized = cleanStudentName(text).toLowerCase();
  return COMMON_HEADER_WORDS.has(normalized);
}

