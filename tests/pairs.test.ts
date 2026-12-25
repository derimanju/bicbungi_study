import { describe, expect, it } from 'vitest';
import pairsJson from '../data/pairs.json';
import { concepts } from '../src/lib/data';
import { chosung, isCorrect, mergePairLog, norm, openPairs, pickPairs, recordPair, type Pair } from '../src/lib/pairs';

const pairs = pairsJson as Pair[];

describe('짝 용어 데이터', () => {
  it('id가 겹치지 않고, 있는 개념만 가리킨다', () => {
    const ids = new Set(concepts.map(c => c.id));
    expect(new Set(pairs.map(p => p.id)).size).toBe(pairs.length);
    for (const p of pairs) for (const c of p.concepts) expect(ids.has(c), p.id).toBe(true);
  });
  it('설명에 정답이 드러나지 않는다', () => {
    for (const p of pairs) for (const s of [p.a, p.b]) for (const other of [p.a, p.b])
      expect(norm(s.desc).includes(norm(other.answer)), `${p.id}: ${other.answer}`).toBe(false);
  });
});

describe('채점·힌트·출제', () => {
  const side = { desc: '', answer: '1종 오류', alias: ['1종'] };
  it('띄어쓰기 무시, 별칭 인정, 빈칸은 오답', () => {
    expect(isCorrect('1종오류', side)).toBe(true);
    expect(isCorrect(' 1종 ', side)).toBe(true);
    expect(isCorrect('2종 오류', side)).toBe(false);
    expect(isCorrect('', side)).toBe(false);
  });
  it('초성', () => expect(chosung('초기하분포')).toBe('ㅊㄱㅎㅂㅍ'));
  it('배운 개념의 짝만 열린다', () => {
    expect(openPairs(pairs, { c029: 1 })).toEqual([]);
    expect(openPairs(pairs, { c029: 1, c031: 1 }).map(p => p.id)).toEqual(['이항-초기하']);
  });
  it('틀린 짝 먼저, 그다음 안 푼 짝', () => {
    const three = pairs.slice(0, 3);
    const log = recordPair(recordPair({}, three[0].id, true), three[2].id, false);
    expect(pickPairs(three, log, () => 0.5).map(p => p.id)).toEqual([three[2].id, three[1].id, three[0].id]);
  });
  it('기록 합치기: 더 많이 푼 쪽', () => {
    expect(mergePairLog({ x: { r: 1, w: 0, ok: true } }, { x: { r: 1, w: 1, ok: false } }).x.w).toBe(1);
  });
});
