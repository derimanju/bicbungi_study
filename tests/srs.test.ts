import { describe, expect, it } from 'vitest';
import { applyAnswer, dueIds, nextInterval, scheduleTomorrow, weakIds } from '../src/lib/srs';
import { emptyState } from '../src/lib/types';

const T = '2026-12-18';

describe('간격 반복', () => {
  it('처음 정답: b=1, 1일 뒤', () => {
    expect(applyAnswer(undefined, true, T)).toEqual({ b: 1, d: '2026-12-19', r: 1, w: 0 });
  });
  it('정답이 이어지면 1 → 3 → 7 → 14일, 4단계에서 멈춤', () => {
    let p = applyAnswer(undefined, true, T);
    const gaps = [1];
    for (let i = 0; i < 4; i++) {
      p = applyAnswer(p, true, T);
      gaps.push(nextInterval(p));
    }
    expect(gaps).toEqual([1, 3, 7, 14, 14]);
    expect(p.b).toBe(4);
    expect(p.d).toBe('2027-01-01');
  });
  it('오답(모르겠어요 포함): b=0, 내일', () => {
    const p = applyAnswer({ b: 3, d: T, r: 3, w: 0 }, false, T);
    expect(p).toEqual({ b: 0, d: '2026-12-19', r: 3, w: 1 });
  });
  it('무한 연습은 r/w만 올리고 b·d는 그대로', () => {
    const prev = { b: 2, d: '2026-12-25', r: 2, w: 0 };
    expect(applyAnswer(prev, true, T, true)).toEqual({ ...prev, r: 3 });
    expect(applyAnswer(prev, false, T, true)).toEqual({ ...prev, w: 1 });
  });
  it('원본 기록은 바꾸지 않는다', () => {
    const prev = { b: 1, d: T, r: 1, w: 0 };
    applyAnswer(prev, true, T);
    expect(prev).toEqual({ b: 1, d: T, r: 1, w: 0 });
  });
  it('객관식 오답 → 첫 OX를 내일 복습으로', () => {
    expect(scheduleTomorrow({ b: 3, d: '2027-01-10', r: 5, w: 0 }, T)).toEqual({ b: 0, d: '2026-12-19', r: 5, w: 0 });
  });
  it('오늘 복습 = d ≤ 오늘, 약점 = b == 0', () => {
    const st = emptyState();
    st.p = {
      a: { b: 1, d: '2026-12-17', r: 1, w: 0 },
      b: { b: 0, d: T, r: 0, w: 1 },
      c: { b: 2, d: '2026-12-20', r: 2, w: 0 },
    };
    expect(dueIds(st, ['a', 'b', 'c', 'x'], T)).toEqual(['a', 'b']);
    expect(weakIds(st, ['a', 'b', 'c', 'x'])).toEqual(['b']);
  });
  it('월말·연말을 넘겨도 날짜 계산이 맞다', () => {
    expect(applyAnswer({ b: 3, d: T, r: 0, w: 0 }, true, '2026-12-30').d).toBe('2027-01-13');
    expect(applyAnswer(undefined, false, '2027-02-28').d).toBe('2027-03-01');
  });
});
