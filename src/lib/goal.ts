// 오늘 목표 · 연속일 · 캘린더 — docs/SPEC.md 2.6
import { addDays, isWeekend, weekday } from './dates';
import type { DayLog, PlanWeek } from './types';

export const GOAL_Q = 20;
export const GOAL_NEW = 3;

/** 오늘 더 배울 수 있는 새 개념 수. 하루 GOAL_NEW개까지만 (다 배우면 내일 이어서, 문제는 계속 풀 수 있음) */
export const newLeftToday = (log: DayLog | undefined): number => Math.max(0, GOAL_NEW - (log?.n ?? 0));

export interface DayInput {
  log: DayLog | undefined;
  date: string;
  dueCount: number;
  freshCount: number; // 아직 안 본(더 배울) 개념 수
}

/** 완료 조건: 복습 0 AND 문제 ≥ 20 AND (주말 OR 새 개념 ≥ 3 OR 더 배울 개념 없음) */
export function isDayComplete({ log, date, dueCount, freshCount }: DayInput): boolean {
  const l = log ?? { n: 0, q: 0, done: 0 };
  return dueCount === 0 && l.q >= GOAL_Q && (isWeekend(date) || l.n >= GOAL_NEW || freshCount === 0);
}

/** 오늘(미완료면 어제)부터 거꾸로 연속 완료일 수 */
export function streak(log: Record<string, DayLog>, t: string): number {
  let d = log[t]?.done ? t : addDays(t, -1);
  let n = 0;
  while (log[d]?.done) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/**
 * 그날 목표 달성률 0~1 (캘린더 칸 채우기용).
 * 완료한 날 = 1. 그 밖에는 평일: (문제 q/20 + 새 개념 n/3) ÷ 2, 주말: 문제 q/20.
 * 완료 판정에는 "남은 복습 0"도 들어가므로, 완료 전에는 최대 0.95로 둔다.
 */
export function dayProgress(log: DayLog | undefined, date: string): number {
  if (!log) return 0;
  if (log.done) return 1;
  const q = Math.min(log.q, GOAL_Q) / GOAL_Q;
  const p = isWeekend(date) ? q : (q + Math.min(log.n, GOAL_NEW) / GOAL_NEW) / 2;
  return Math.min(p, 0.95);
}

export type CellState = 'done' | 'today' | 'missed' | 'future' | 'off';
export interface CalCell { date: string; state: CellState; progress: number }

/** 계획 시작일부터 weeks×7일 캘린더 + 달성/경과 일수 */
/**
 * 계획 기간(start ~ end) 캘린더. 줄은 월요일부터 시작한다.
 * 계획 시작 전 칸(같은 주의 앞날)은 'off'로 비워 두고 달성 집계에서 뺀다.
 */
export function calendar(start: string, end: string, log: Record<string, DayLog>, t: string) {
  const rows: CalCell[][] = [];
  let past = 0, hit = 0;
  const first = addDays(start, -((weekday(start) + 6) % 7)); // 그 주 월요일
  for (let mon = first; mon <= end; mon = addDays(mon, 7)) {
    const row: CalCell[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(mon, i);
      if (date < start || date > end) { row.push({ date, state: 'off', progress: 0 }); continue; }
      const ok = !!log[date]?.done, isT = date === t, isP = date < t;
      if (isP || isT) { past++; if (ok) hit++; }
      row.push({ date, state: ok ? 'done' : isT ? 'today' : isP ? 'missed' : 'future', progress: dayProgress(log[date], date) });
    }
    rows.push(row);
  }
  return { rows, past, hit };
}

/** 오늘이 속한 주차 (시작 전이면 null) */
export function currentWeek(plan: PlanWeek[], t: string): PlanWeek | null {
  let c: PlanWeek | null = null;
  for (const w of plan) if (t >= w.start) c = w;
  return c;
}
