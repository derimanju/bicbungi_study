import { describe, expect, it } from 'vitest';
import { concepts } from '../src/lib/data';
import { toLines } from '../src/lib/layout';

const join = (ls: { term: string; body: string }[]) => ls.map(l => l.term + l.body);

describe('개념 설명 줄 나누기', () => {
  it('문장마다 한 줄, "용어:"는 굵게 뗀다', () => {
    const ls = toLines('1종 오류: 귀무가설이 맞는데 기각함. 2종 오류: 귀무가설이 틀렸는데 채택함.', '1종 오류 · 2종 오류');
    expect(ls).toEqual([
      { term: '1종 오류:', body: '귀무가설이 맞는데 기각함.' },
      { term: '2종 오류:', body: '귀무가설이 틀렸는데 채택함.' },
    ]);
  });
  it('"A = B, C = D" 목록은 항목마다 한 줄', () => {
    const ls = toLines('대표값. 평균 = 합 ÷ 개수, 중앙값 = 한가운데 값, 최빈값 = 가장 많이 나온 값.', '평균 · 중앙값 · 최빈값');
    expect(ls.map(l => l.term)).toEqual(['', '평균 =', '중앙값 =', '최빈값 =']);
  });
  it('", 표본은 …"처럼 제목 용어에서 나눈다', () => {
    const ls = toLines('모집단은 알고 싶은 대상 전체, 표본은 그중 일부를 뽑은 것.', '모집단 · 표본');
    expect(ls).toEqual([
      { term: '모집단', body: '은 알고 싶은 대상 전체' },
      { term: '표본', body: '은 그중 일부를 뽑은 것.' },
    ]);
  });
  it('소수점·공식은 자르지 않는다', () => {
    expect(join(toLines('AUC 0.5 = 무작위. P(A|B) = P(A와 B 동시) ÷ P(B).', 'AUC'))).toEqual(['AUC 0.5 = 무작위.', 'P(A|B) = P(A와 B 동시) ÷ P(B).']);
  });
  it('모든 카드: 나눈 뒤 이어 붙이면 글자가 빠지지 않는다', () => {
    for (const c of concepts) for (const t of [c.definition, c.easy, c.examPoint]) {
      const strip = (s: string) => s.replace(/[\s,:=]/g, '');
      expect(strip(join(toLines(t, c.title)).join(''))).toBe(strip(t));
    }
  });
});
