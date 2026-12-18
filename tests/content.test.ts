import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/lib/contentCheck';
import { concepts, glossary, plan } from '../src/lib/data';

describe('콘텐츠 규칙 (data/*.json)', () => {
  it('용어 풀이 누락·OX 부족·선수 개념 오류가 없다', () => {
    expect(checkContent(concepts, glossary, plan.length)).toEqual([]);
  });
  it('검사기가 실제로 잡아낸다', () => {
    const bad = [{ ...concepts[0], id: 'x1', definition: '정규분포 아닌 감마분포', week: 11, prerequisites: ['zzz'], questions: concepts[0].questions.slice(0, 1).map(q => ({ ...q, id: 'x1-q1' })) }];
    const kinds = checkContent(bad, glossary).map(i => i.kind + ':' + i.detail);
    expect(kinds).toContain('용어 풀이 없음:감마분포');
    expect(kinds).toContain('선수 개념 없음:zzz');
    expect(kinds).toContain('주차 오류:11');
    expect(kinds.some(k => k.startsWith('OX 부족'))).toBe(true);
  });
});
