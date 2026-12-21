import { describe, expect, it } from 'vitest';
import { calendar, currentWeek, dayProgress, isDayComplete, newLeftToday, streak } from '../src/lib/goal';
import { plan } from '../src/lib/data';

const MON = '2026-12-21', SAT = '2026-12-26';
const L = (n: number, q: number) => ({ n, q, done: 0 as const });

describe('오늘 목표 판정', () => {
  it('평일: 복습 0 + 20문제 + 새 개념 3개면 완료', () => {
    expect(isDayComplete({ log: L(3, 20), date: MON, dueCount: 0, freshCount: 5 })).toBe(true);
  });
  it('평일에 새 개념이 3개 미만이면 미완료', () => {
    expect(isDayComplete({ log: L(2, 30), date: MON, dueCount: 0, freshCount: 5 })).toBe(false);
  });
  it('평일이라도 더 배울 개념이 없으면 새 개념 조건 면제', () => {
    expect(isDayComplete({ log: L(0, 20), date: MON, dueCount: 0, freshCount: 0 })).toBe(true);
  });
  it('주말은 새 개념 조건 없음', () => {
    expect(isDayComplete({ log: L(0, 20), date: SAT, dueCount: 0, freshCount: 5 })).toBe(true);
  });
  it('복습이 남아 있으면 미완료', () => {
    expect(isDayComplete({ log: L(3, 40), date: MON, dueCount: 1, freshCount: 5 })).toBe(false);
  });
  it('문제 20개 미만이면 미완료 (앱만 열어도 완료 금지)', () => {
    expect(isDayComplete({ log: L(3, 19), date: SAT, dueCount: 0, freshCount: 0 })).toBe(false);
    expect(isDayComplete({ log: undefined, date: SAT, dueCount: 0, freshCount: 0 })).toBe(false);
  });
});

describe('연속 학습일', () => {
  const D = { n: 0, q: 20, done: 1 as const };
  it('오늘 완료면 오늘부터 센다', () => {
    expect(streak({ '2026-12-20': D, '2026-12-21': D, '2026-12-22': D }, '2026-12-22')).toBe(3);
  });
  it('오늘 미완료면 어제부터 센다', () => {
    expect(streak({ '2026-12-20': D, '2026-12-21': D }, '2026-12-22')).toBe(2);
  });
  it('중간에 빠진 날이 있으면 끊긴다', () => {
    expect(streak({ '2026-12-19': D, '2026-12-21': D }, '2026-12-21')).toBe(1);
  });
  it('기록 없으면 0', () => expect(streak({}, '2026-12-21')).toBe(0));
});

describe('캘린더 · 주차', () => {
  it('계획 시작(12/19 토) 주부터 2/28까지, 줄은 월요일 시작', () => {
    const { rows } = calendar(plan[0].start, '2027-02-28', {}, '2026-12-18');
    expect(rows).toHaveLength(11);
    expect(rows[0][0].date).toBe('2026-12-14');
    expect(rows[0].map(c => c.state)).toEqual(['off', 'off', 'off', 'off', 'off', 'future', 'future']);
    expect(rows[10][6].date).toBe('2027-02-28');
  });
  it('시작 전 칸은 달성 집계에서 뺀다', () => {
    const { past } = calendar('2026-12-19', '2027-02-28', {}, '2026-12-20');
    expect(past).toBe(2);
  });
  it('완료/오늘/지난 미완료/미래 상태와 달성 수', () => {
    const log = { '2026-12-21': { n: 3, q: 20, done: 1 as const } };
    const { rows, past, hit } = calendar('2026-12-21', '2026-12-27', log, '2026-12-23');
    expect(rows[0].map(c => c.state)).toEqual(['done', 'missed', 'today', 'future', 'future', 'future', 'future']);
    expect([hit, past]).toEqual([1, 3]);
  });
  it('현재 주차', () => {
    expect(currentWeek(plan, '2026-12-18')).toBeNull();
    expect(currentWeek(plan, '2026-12-21')?.week).toBe(1);
    expect(currentWeek(plan, '2027-01-17')?.week).toBe(4);
    expect(currentWeek(plan, '2027-03-10')?.week).toBe(10);
  });
});

describe('그날 목표 달성률 (캘린더 채우기)', () => {
  it('기록 없으면 0, 완료면 1', () => {
    expect(dayProgress(undefined, MON)).toBe(0);
    expect(dayProgress({ n: 0, q: 0, done: 1 }, MON)).toBe(1);
  });
  it('평일: 문제와 새 개념을 반씩', () => {
    expect(dayProgress(L(0, 10), MON)).toBe(0.25); // 문제 50% → 절반의 절반
    expect(dayProgress(L(3, 0), MON)).toBe(0.5);
    expect(dayProgress(L(1, 10), MON)).toBeCloseTo((0.5 + 1 / 3) / 2);
  });
  it('주말: 문제만', () => {
    expect(dayProgress(L(0, 10), SAT)).toBe(0.5);
  });
  it('목표를 넘겨도 완료 전(복습 남음)이면 0.95까지', () => {
    expect(dayProgress(L(5, 40), MON)).toBe(0.95);
  });
  it('캘린더 칸에 달성률이 들어간다', () => {
    const { rows } = calendar('2026-12-21', '2026-12-27', { '2026-12-22': L(0, 10) }, '2026-12-23');
    expect(rows[0].map(c => c.progress)).toEqual([0, 0.25, 0, 0, 0, 0, 0]);
  });
});

describe('하루 새 개념 한도', () => {
  it('하루 3개까지, 다 배우면 0', () => {
    expect(newLeftToday(undefined)).toBe(3);
    expect(newLeftToday({ n: 1, q: 0, done: 0 })).toBe(2);
    expect(newLeftToday({ n: 3, q: 0, done: 0 })).toBe(0);
    expect(newLeftToday({ n: 5, q: 0, done: 0 })).toBe(0);
  });
});
