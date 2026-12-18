import { describe, expect, it } from 'vitest';
import { concepts } from '../src/lib/data';
import { buildIdMap, migrateState, normalize } from '../src/lib/migrate';

describe('시제품 진도 이전 (bdq-v1)', () => {
  it('id 변환 맵: c0q0 → c001-q1, c11q1 → c012-q2', () => {
    const m = buildIdMap(concepts);
    expect(m.c0q0).toBe('c001-q1');
    expect(m.c11q1).toBe('c012-q2');
    expect(m.c0).toBe('c001');
    expect(Object.keys(m)).toHaveLength(12 + 24);
  });
  it('문제 진도·본 개념·일별 기록을 그대로 옮긴다', () => {
    const old = {
      p: { c0q0: { b: 1, d: '2026-12-19', r: 1, w: 0 }, c9q1: { b: 0, d: '2026-12-19', r: 0, w: 1 } },
      seen: { c0: 1, c9: 1 },
      log: { '2026-12-18': { n: 3, q: 24, done: 1 } },
    };
    expect(migrateState(old, concepts)).toEqual({
      p: { 'c001-q1': { b: 1, d: '2026-12-19', r: 1, w: 0 }, 'c010-q2': { b: 0, d: '2026-12-19', r: 0, w: 1 } },
      seen: { c001: 1, c010: 1 },
      log: { '2026-12-18': { n: 3, q: 24, done: 1 } },
    });
  });
  it('옛 문제 id와 새 개념 id(c001)가 섞여 있어도 새 id는 그대로 유지된다', () => {
    const mixed = { p: { c0q0: { b: 1, d: 'x', r: 1, w: 0 } }, seen: { c0: 1, c002: 1 }, log: {} };
    expect(migrateState(mixed, concepts).seen).toEqual({ c001: 1, c002: 1 });
  });
  it('새 형식은 그대로 둔다', () => {
    const cur = { p: { 'c001-q1': { b: 1, d: '2026-12-19', r: 1, w: 0 } }, seen: { c001: 1 }, log: {} };
    expect(migrateState(cur, concepts)).toEqual(cur);
  });
  it('log가 없던 옛 데이터, 깨진 값도 안전하게', () => {
    expect(migrateState({ p: { c0q0: { b: 0, d: 'x', r: 0, w: 1 } }, seen: {} }, concepts).log).toEqual({});
    expect(normalize(null)).toEqual({ p: {}, seen: {}, log: {} });
    expect(normalize('garbage')).toEqual({ p: {}, seen: {}, log: {} });
  });
  it('맵에 없는 옛 id는 버린다', () => {
    expect(migrateState({ p: { c99q0: { b: 0, d: 'x', r: 0, w: 1 } }, seen: { c99: 1 } }, concepts)).toEqual({ p: {}, seen: {}, log: {} });
  });
});
