import { describe, expect, it } from 'vitest';
import pairsJson from '../data/pairs.json';
import termsJson from '../data/terms.json';
import { concepts } from '../src/lib/data';
import { buildPairs, chosung, isCorrect, mergePairLog, norm, openPairs, pickPairs, recordPair, todayConcepts, type CuratedPair, type Side } from '../src/lib/pairs';

const curated = pairsJson as CuratedPair[];
const terms = termsJson as Record<string, Side[]>;
const pairs = buildPairs(concepts, terms, curated);

describe('짝 용어 데이터', () => {
  it('id가 겹치지 않고, 있는 개념만 가리킨다', () => {
    const ids = new Set(concepts.map(c => c.id));
    expect(new Set(pairs.map(p => p.id)).size).toBe(pairs.length);
    for (const p of pairs) for (const c of p.concepts) expect(ids.has(c), p.id).toBe(true);
  });
  it('모든 개념 카드에 쓸 용어가 있다', () => {
    for (const c of concepts) expect(terms[c.id]?.length, c.id).toBeGreaterThan(0);
  });
  it('설명에 정답이 드러나지 않는다', () => {
    for (const p of pairs) for (const s of p.sides) for (const other of p.sides)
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
    expect(openPairs(pairs, { c029: 1 }).map(p => p.id)).toEqual(['c029']); // 짝(초기하)은 아직 안 열림
    expect(openPairs(pairs, { c029: 1, c031: 1 }).map(p => p.id)).toEqual(['c029', 'c031', '이항-초기하']);
  });
  it('틀린 것 → 오늘 개념 → 덜 푼 것 순', () => {
    const three = pairs.slice(0, 3);
    const log = recordPair(recordPair({}, three[0].id, true), three[2].id, false);
    expect(pickPairs(three, log, () => 0.5).map(p => p.id)).toEqual([three[2].id, three[1].id, three[0].id]);
    expect(pickPairs(three, log, () => 0.5, new Set(three[0].concepts)).map(p => p.id)).toEqual([three[2].id, three[0].id, three[1].id]);
  });
  it('오늘 답했거나 복습할 개념을 찾는다', () => {
    const t = '2026-12-25';
    const st = { seen: {}, log: {}, p: {
      'c001-q1': { b: 2, d: '2026-12-28', r: 2, w: 0 }, // 오늘 맞힘 (+3일)
      'c002-q1': { b: 2, d: '2026-12-27', r: 2, w: 0 }, // 어제 맞힘
      'c003-q1': { b: 0, d: '2026-12-25', r: 0, w: 1 }, // 오늘 복습 예정
    } };
    expect([...todayConcepts(concepts, st, t)].sort()).toEqual(['c001', 'c003']);
  });
  it('기록 합치기: 더 많이 푼 쪽', () => {
    expect(mergePairLog({ x: { r: 1, w: 0, ok: true } }, { x: { r: 1, w: 1, ok: false } }).x.w).toBe(1);
  });
});
