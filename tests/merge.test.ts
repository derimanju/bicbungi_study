import { describe, expect, it } from 'vitest';
import { mergeState, sameState } from '../src/lib/merge';
import { emptyState, type State } from '../src/lib/types';

describe('진도 합치기 (기기 + 클라우드)', () => {
  it('본 개념은 합집합', () => {
    const a = { ...emptyState(), seen: { c013: 1 } } as State;
    const b = { ...emptyState(), seen: { c014: 1 } } as State;
    expect(Object.keys(mergeState(a, b).seen).sort()).toEqual(['c013', 'c014']);
  });
  it('문제 진도는 더 많이 푼 쪽', () => {
    const a: State = { ...emptyState(), p: { q1: { b: 1, d: '2026-12-21', r: 1, w: 0 } } };
    const b: State = { ...emptyState(), p: { q1: { b: 2, d: '2026-12-23', r: 2, w: 0 }, q2: { b: 0, d: '2026-12-21', r: 0, w: 1 } } };
    const m = mergeState(a, b);
    expect(m.p.q1.r).toBe(2);
    expect(m.p.q2.w).toBe(1);
    expect(mergeState(b, a).p.q1.r).toBe(2);
  });
  it('날짜 기록은 큰 값, 완료는 한쪽만 완료여도 완료', () => {
    const a: State = { ...emptyState(), log: { '2026-12-20': { n: 3, q: 5, done: 0 } } };
    const b: State = { ...emptyState(), log: { '2026-12-20': { n: 1, q: 20, done: 1 } } };
    expect(mergeState(a, b).log['2026-12-20']).toEqual({ n: 3, q: 20, done: 1 });
  });
  it('같은 진도면 sameState', () => {
    const a: State = { p: { x: { b: 0, d: 'd', r: 0, w: 0 } }, seen: { c: 1 }, log: {} };
    expect(sameState(a, mergeState(a, emptyState()))).toBe(true);
  });
});
