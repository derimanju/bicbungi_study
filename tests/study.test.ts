import { describe, expect, it } from 'vitest';
import { concepts, glossary } from '../src/lib/data';
import { freshConcepts, unseenCount, isFailRisk, mask, multipleChoice, newConceptItems, practiceItems, subjectStat, reviewIds } from '../src/lib/study';
import { emptyState, type Rng } from '../src/lib/types';

/** 고정 시드 난수 */
const seeded = (seed: number): Rng => () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

describe('새 개념 고르기 (계획 순서)', () => {
  it('처음에는 1주차 카드부터 3개', () => {
    expect(freshConcepts(concepts, emptyState()).map(c => c.id)).toEqual(['c013', 'c014', 'c015']);
  });
  it('선수 개념을 안 본 카드는 건너뛰고, 같은 세트에서 먼저 배우면 넣는다', () => {
    // c014(모수·통계량)는 c013이 선수 개념 → c013 바로 뒤에 올 수 있다
    expect(freshConcepts(concepts, emptyState(), 4).map(c => c.id)).toEqual(['c013', 'c014', 'c015', 'c016']);
  });
  it('본 개념은 빠지고 다음 주차로 넘어간다', () => {
    const st = emptyState();
    concepts.filter(c => c.week === 1).forEach(c => (st.seen[c.id] = 1));
    expect(freshConcepts(concepts, st).map(c => c.week)).toEqual([2, 2, 2]);
  });
  it('주차가 늦어도 선수 개념보다 앞서지 않는다', () => {
    const st = emptyState();
    const seenOrder: string[] = [];
    for (let i = 0; i < 200; i++) {
      const f = freshConcepts(concepts, st);
      if (!f.length) break;
      f.forEach(c => { for (const p of c.prerequisites) expect(st.seen[p] || seenOrder.includes(p)).toBeTruthy(); seenOrder.push(c.id); st.seen[c.id] = 1; });
    }
    expect(seenOrder).toHaveLength(concepts.length);
    const weeks = seenOrder.map(id => concepts.find(c => c.id === id)!.week);
    expect(weeks).toEqual([...weeks].sort((a, b) => a - b));
  });
  it('남은 개념 수', () => {
    const st = emptyState();
    st.seen.c001 = 1;
    expect(unseenCount(concepts, st)).toBe(concepts.length - 1);
  });
  it('개념 카드 다음에 그 개념의 OX가 온다', () => {
    const items = newConceptItems([concepts[0]], seeded(1));
    expect(items[0]).toEqual({ k: 'c', id: 'c001' });
    expect(items.slice(1).map(i => ('id' in i ? i.id : '')).sort()).toEqual(['c001-q1', 'c001-q2']);
  });
  it('OX 순서가 매번 고정 패턴(O→X)이 아니다', () => {
    const rng = seeded(7);
    const firsts = new Set(Array.from({ length: 20 }, () => JSON.stringify(newConceptItems([concepts[0]], rng)[1])));
    expect(firsts.size).toBe(2);
  });
});

describe('가림 처리', () => {
  it('"배깅 vs 부스팅" → 둘 다 가림', () => {
    expect(mask('배깅은 병렬, 부스팅은 순차', '배깅 vs 부스팅')).toBe('○○은 병렬, ○○은 순차');
  });
  it('괄호 속 영문 이름도 가림', () => {
    expect(mask('하둡은 Hadoop이라고 쓴다', '하둡 (Hadoop)')).toBe('○○은 ○○이라고 쓴다');
  });
  it('· 로 나뉜 이름, 한 글자 조각은 무시', () => {
    expect(mask('정밀도와 재현율과 F1', '정밀도 · 재현율 · F1')).toBe('○○와 ○○과 ○○');
    expect(mask('1종 오류', '1종 오류 · 2종 오류')).toBe('○○');
  });
});

describe('4지선다', () => {
  it('보기 4개, 정답 1개, 중복 없음', () => {
    const rng = seeded(1);
    for (let i = 0; i < 50; i++) {
      const { ch, a } = multipleChoice('정답', ['정답', 'a', 'b', 'c', 'd', 'a'], rng);
      expect(ch).toHaveLength(4);
      expect(ch[a]).toBe('정답');
      expect(new Set(ch).size).toBe(4);
    }
  });
});

describe('무한 연습', () => {
  const st = emptyState();
  ['c001', 'c004', 'c007', 'c010'].forEach(id => (st.seen[id] = 1));

  it('배운 개념이 없으면 빈 목록', () => {
    expect(practiceItems(10, concepts, glossary, emptyState())).toEqual([]);
  });
  it('10문제, 배운 개념에서만 출제', () => {
    for (let s = 1; s < 30; s++) {
      const items = practiceItems(10, concepts, glossary, st, seeded(s));
      expect(items).toHaveLength(10);
      for (const it of items) {
        if (it.k === 'q') expect(st.seen[it.id.split('-')[0]]).toBe(1);
        if (it.k === 'm' && it.c) expect(st.seen[it.c]).toBe(1);
        if (it.k === 'm') expect(it.ch[it.a]).toBeDefined();
      }
    }
  });
  it('개념 지문에 개념 이름이 드러나지 않는다', () => {
    for (let s = 1; s < 30; s++) {
      for (const it of practiceItems(10, concepts, glossary, st, seeded(s))) {
        if (it.k !== 'm' || !it.c) continue;
        const title = concepts.find(c => c.id === it.c)!.title;
        expect(it.ch[it.a]).toBe(title);
        for (const part of title.split(/ vs | · | \(|\)/).map(x => x.trim()).filter(x => x.length > 1))
          expect(it.txt).not.toContain(part);
      }
    }
  });
  it('조합이 충분하면 같은 (유형, 개념)이 겹치지 않는다 (용어 문제는 개념과 무관해 제외)', () => {
    for (let s = 1; s < 30; s++) {
      const keys = practiceItems(10, concepts, glossary, st, seeded(s)).flatMap(it =>
        it.k === 'q' ? ['ox' + it.id.split('-')[0]] : it.k === 'm' && it.c ? [it.lab + it.c] : []);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe('과목별 정답률', () => {
  it('정답률과 과락 위험(50% 미만)', () => {
    const st = emptyState();
    st.p['c010-q1'] = { b: 0, d: '2026-12-19', r: 1, w: 2 };
    const s4 = subjectStat(concepts, 4, st);
    expect(s4).toMatchObject({ r: 1, w: 2, pct: 33 });
    expect(isFailRisk(s4)).toBe(true);
    expect(subjectStat(concepts, 1, st).pct).toBeNull();
    expect(isFailRisk(subjectStat(concepts, 1, st))).toBe(false);
  });
});

describe('합친 복습', () => {
  const ids = (n: number, k: string) => Array.from({ length: n }, (_, i) => k + i);
  it('복습은 모두, 약점은 20문제까지만 채운다 (중복 없음)', () => {
    const r = reviewIds(ids(15, 'd'), [...ids(10, 'w'), 'd0'], seeded(3));
    expect(r).toHaveLength(20);
    expect(new Set(r).size).toBe(20);
    expect(r.slice(0, 15).every(x => x.startsWith('d'))).toBe(true);
  });
  it('복습이 20개를 넘으면 복습만 모두', () => {
    expect(reviewIds(ids(25, 'd'), ids(5, 'w'), seeded(3))).toHaveLength(25);
  });
});
