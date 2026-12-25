// 학습 세션 기록 (알림 시간 추천용) — docs/SPEC.md 3. 순수 함수 부분.
export interface SubjStat { answered: number; correct: number; newConcepts: number }
export interface StudySession {
  openedAt: string; openedAtMs: number; date: string; hour: number; weekday: string;
  startedAt: string | null; startedAtMs: number | null; endedAt: string | null; endedAtMs: number | null;
  minutes: number; answered: number; correct: number; newConcepts: number;
  modes: string[]; bySubject: Record<string, SubjStat>; tz: 'Asia/Seoul';
}

export const IDLE_MS = 30 * 60 * 1000; // 30분 비활성 → 새 세션

/** ms → KST ISO 문자열 (예: 2026-12-18T21:05:09+09:00) */
export const kst = (ms: number): string => new Date(ms + 324e5).toISOString().replace(/\.\d+Z$/, '+09:00');

export function newSession(now: number, rand: string): { id: string; data: StudySession } {
  const k = kst(now);
  return {
    id: k.slice(0, 10) + '_' + k.slice(11, 19).replace(/:/g, '') + '_' + rand,
    data: {
      openedAt: k, openedAtMs: now, date: k.slice(0, 10), hour: +k.slice(11, 13),
      weekday: ['일', '월', '화', '수', '목', '금', '토'][new Date(now + 324e5).getUTCDay()],
      startedAt: null, startedAtMs: null, endedAt: null, endedAtMs: null,
      minutes: 0, answered: 0, correct: 0, newConcepts: 0, modes: [], bySubject: {}, tz: 'Asia/Seoul',
    },
  };
}

export type RecEvent = { k: 'start'; mode: string } | { k: 't' } | { k: 'c'; subject: string } | { k: 'q'; subject: string; ok: boolean };

/** 이벤트 하나를 반영한 새 세션 (원본은 바꾸지 않음). subject는 '1과목' 같은 짧은 이름, 없으면 '기타' */
export function recordEvent(s: StudySession, ev: RecEvent, now: number): StudySession {
  const d: StudySession = structuredClone(s);
  if (!d.startedAtMs) { d.startedAtMs = now; d.startedAt = kst(now); }
  if (ev.k === 'start') {
    if (!d.modes.includes(ev.mode)) d.modes.push(ev.mode);
    return d;
  }
  d.endedAtMs = now;
  d.endedAt = kst(now);
  d.minutes = Math.round((now - d.startedAtMs) / 6e3) / 10;
  if (ev.k === 't') return d; // 짝 용어 입력: 시간만
  const b = d.bySubject[ev.subject] ?? (d.bySubject[ev.subject] = { answered: 0, correct: 0, newConcepts: 0 });
  if (ev.k === 'c') { d.newConcepts++; b.newConcepts++; }
  else { d.answered++; b.answered++; if (ev.ok) { d.correct++; b.correct++; } }
  return d;
}

export const isIdle = (s: StudySession, now: number): boolean => now - (s.endedAtMs ?? s.openedAtMs) > IDLE_MS;
