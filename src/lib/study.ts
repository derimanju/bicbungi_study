// 학습 세트 구성 — 새 개념 / 복습 / 약점 / 무한 연습 (docs/SPEC.md 2.1, 2.4)
import type { Concept, GlossaryEntry, Rng, State } from './types';

export type Item =
  | { k: 'c'; id: string }
  | { k: 'q'; id: string }
  | { k: 'm'; lab: string; pr: string; txt: string; ch: string[]; a: number; e: string; c: string | null };

export const NEW_PER_SESSION = 3; // 평일 목표(새 개념 3개)와 같음

/**
 * 다음에 배울 개념 (최대 n개).
 * 계획 주차 순 → 같은 주차는 data 순서. 선수 개념을 아직 안 봤으면 건너뛰고,
 * 같은 세트 안에서 선수 개념을 먼저 배우면 그 뒤에 넣을 수 있다.
 */
export function freshConcepts(concepts: Concept[], st: State, n = NEW_PER_SESSION): Concept[] {
  const order = concepts
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => !st.seen[c.id])
    .sort((a, b) => a.c.week - b.c.week || a.i - b.i)
    .map(({ c }) => c);
  const ok = new Set(Object.keys(st.seen));
  const out: Concept[] = [];
  let added = true;
  while (out.length < n && added) {
    added = false;
    for (const c of order) {
      if (ok.has(c.id) || !c.prerequisites.every(p => ok.has(p))) continue;
      out.push(c);
      ok.add(c.id);
      added = true;
      break; // 다시 처음부터: 방금 넣은 개념이 앞쪽 카드의 선수 개념일 수 있음
    }
  }
  return out;
}

/** 아직 안 본 개념 수 (선수 개념과 관계없이) — 오늘 목표 판정용 */
export const unseenCount = (concepts: Concept[], st: State): number => concepts.filter(c => !st.seen[c.id]).length;

/** 개념 카드 → 그 개념의 OX. OX 순서는 매번 섞는다(파일은 대부분 O→X 순이라 패턴이 외워지지 않게) */
export function newConceptItems(fresh: Concept[], rng: Rng = Math.random): Item[] {
  return fresh.flatMap(c => [
    { k: 'c', id: c.id } as Item,
    ...shuffle(c.questions, rng).map(q => ({ k: 'q', id: q.id }) as Item),
  ]);
}

export function shuffle<T>(a: T[], rng: Rng): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
export const pick = <T>(a: T[], n: number, rng: Rng): T[] => shuffle(a, rng).slice(0, n);

/** 4지선다: 정답 + 다른 보기 3개를 섞어 돌려준다 */
export function multipleChoice(right: string, pool: string[], rng: Rng): { ch: string[]; a: number } {
  const others = [...new Set(pool)].filter(x => x !== right);
  const ch = shuffle([right, ...pick(others, 3, rng)], rng);
  return { ch, a: ch.indexOf(right) };
}

/** 지문 속 개념 이름을 ○○로 가린다. "배깅 vs 부스팅" → 배깅, 부스팅 각각 */
export function mask(text: string, title: string): string {
  return title
    .split(/ vs | · | \(|\)/)
    .map(x => x.trim())
    .filter(x => x.length > 1)
    .reduce((s, x) => s.split(x).join('○○'), text);
}

const KINDS = ['ox', 'def', 'ana', 'pt', 'term'] as const;
const LABELS = {
  def: ['정의 보고 개념 고르기', '이 설명에 해당하는 개념은?'],
  ana: ['비유 보고 개념 고르기', '이 비유가 설명하는 개념은?'],
  pt: ['시험 포인트 보고 개념 고르기', '이 시험 포인트는 어떤 개념에 대한 것일까?'],
} as const;

/** 무한 연습 n문제. 배운 개념만, 같은 (유형, 개념) 조합은 가능하면 피한다 */
export function practiceItems(
  n: number,
  concepts: Concept[],
  glossary: GlossaryEntry[],
  st: State,
  rng: Rng = Math.random,
): Item[] {
  const cs = concepts.filter(c => st.seen[c.id]);
  if (!cs.length) return [];
  const G = Object.fromEntries(glossary.map(g => [g.term, g.meaning]));
  const terms = glossary.map(g => g.term);
  const out: Item[] = [];
  const used = new Set<string>();
  let tries = 0;
  while (out.length < n) {
    const t = KINDS[Math.floor(rng() * KINDS.length)];
    const c = cs[Math.floor(rng() * cs.length)];
    if (used.has(t + c.id) && tries++ < 60) continue;
    used.add(t + c.id);
    if (t === 'ox') {
      out.push({ k: 'q', id: pick(c.questions, 1, rng)[0].id });
    } else if (t === 'term') {
      const inSeen = terms.filter(w => cs.some(x => (x.definition + x.easy + x.examPoint).includes(w)));
      const w = pick(inSeen.length ? inSeen : terms, 1, rng)[0];
      const m = multipleChoice(G[w], terms.map(k => G[k]), rng);
      out.push({ k: 'm', lab: '용어 뜻 고르기', pr: `"${w}"의 뜻은?`, txt: '', ch: m.ch, a: m.a, e: `${w}: ${G[w]}`, c: null });
    } else {
      const src = t === 'def' ? c.definition : t === 'ana' ? c.easy : c.examPoint;
      const m = multipleChoice(c.title, concepts.map(x => x.title), rng);
      out.push({ k: 'm', lab: LABELS[t][0], pr: LABELS[t][1], txt: mask(src, c.title), ch: m.ch, a: m.a, e: '정답: ' + c.title, c: c.id });
    }
  }
  return out;
}

/** 과목별 정답률 */
export function subjectStat(concepts: Concept[], subjectId: number, st: State) {
  let r = 0, w = 0;
  for (const c of concepts) {
    if (c.subject !== subjectId) continue;
    for (const q of c.questions) {
      const p = st.p[q.id];
      if (p) { r += p.r; w += p.w; }
    }
  }
  const n = r + w;
  return { r, w, n, pct: n ? Math.round((r * 100) / n) : null };
}

export const FAIL_RISK_PCT = 50;
export const isFailRisk = (s: { n: number; pct: number | null }) => s.n > 0 && (s.pct ?? 0) < FAIL_RISK_PCT;

/** 합친 복습: OX 목표 분량과 마지막에 붙는 용어 쓰기 문제 수 */
export const REVIEW_OX = 20;
export const REVIEW_TERMS = 3;

/** 오늘 복습할 것은 모두, 남는 자리(20문제까지)는 약점으로 채운다. 순서는 복습 → 약점 */
export function reviewIds(due: string[], weak: string[], rng: Rng, max = REVIEW_OX): string[] {
  const extra = shuffle(weak.filter(id => !due.includes(id)), rng).slice(0, Math.max(0, max - due.length));
  return [...shuffle(due, rng), ...extra];
}
