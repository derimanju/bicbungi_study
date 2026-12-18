// 날짜는 'YYYY-MM-DD' 문자열로 다룬다 (기기 현지 날짜 기준, 시제품과 동일).

export const fmt = (d: Date): string =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/** 기기 현지 기준 오늘(+n일) */
export const today = (n = 0, now: Date = new Date()): string => {
  const d = new Date(now);
  d.setDate(d.getDate() + n);
  return fmt(d);
};

const toUtc = (ymd: string): number => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const addDays = (ymd: string, n: number): string => fromUtc(toUtc(ymd) + n * 864e5);

/** 0=일 ... 6=토 */
export const weekday = (ymd: string): number => new Date(toUtc(ymd)).getUTCDay();

export const isWeekend = (ymd: string): boolean => {
  const w = weekday(ymd);
  return w === 0 || w === 6;
};

export const diffDays = (from: string, to: string): number => Math.round((toUtc(to) - toUtc(from)) / 864e5);
