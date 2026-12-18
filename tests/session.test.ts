import { describe, expect, it } from 'vitest';
import { linkTerms, termRegex } from '../src/lib/glossary';
import { isIdle, kst, newSession, recordEvent } from '../src/lib/session';
import { glossary } from '../src/lib/data';

const T0 = Date.UTC(2026, 11, 18, 12, 5, 9); // KST 21:05:09 금

describe('학습 세션 기록', () => {
  it('id와 기본 필드 (KST)', () => {
    const { id, data } = newSession(T0, 'ab12');
    expect(id).toBe('2026-12-18_210509_ab12');
    expect(data).toMatchObject({ openedAt: '2026-12-18T21:05:09+09:00', date: '2026-12-18', hour: 21, weekday: '금', tz: 'Asia/Seoul' });
  });
  it('활동 반영: 모드, 문제, 새 개념, 과목별, 분', () => {
    let d = newSession(T0, 'x').data;
    d = recordEvent(d, { k: 'start', mode: 'new' }, T0 + 1000);
    d = recordEvent(d, { k: 'c', subject: '3과목' }, T0 + 2000);
    d = recordEvent(d, { k: 'q', subject: '3과목', ok: true }, T0 + 61000);
    d = recordEvent(d, { k: 'q', subject: '기타', ok: false }, T0 + 121000);
    expect(d).toMatchObject({ modes: ['new'], answered: 2, correct: 1, newConcepts: 1, minutes: 2 });
    expect(d.bySubject).toEqual({ '3과목': { answered: 1, correct: 1, newConcepts: 1 }, 기타: { answered: 1, correct: 0, newConcepts: 0 } });
    expect(d.startedAt).toBe(kst(T0 + 1000));
  });
  it('30분 넘게 비활성이면 새 세션 대상', () => {
    const d = newSession(T0, 'x').data;
    expect(isIdle(d, T0 + 30 * 60e3)).toBe(false);
    expect(isIdle(d, T0 + 30 * 60e3 + 1)).toBe(true);
  });
});

describe('용어 풀이 링크', () => {
  const re = termRegex(glossary);
  it('긴 단어 우선: 회귀계수가 회귀보다 먼저', () => {
    expect(linkTerms('회귀계수', re)).toBe('<button class="term" data-t="회귀계수">회귀계수</button>');
  });
  it('FPR이 FP보다 먼저, HTML은 이스케이프', () => {
    const h = linkTerms('<b>FPR</b>', re);
    expect(h).toContain('&lt;b&gt;');
    expect(h).toContain('data-t="FPR"');
    expect(h).not.toContain('data-t="FP"');
  });
});
