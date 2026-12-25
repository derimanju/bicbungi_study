// 용어 직접 쓰기 (주관식) — docs/SPEC.md 2.10. 순수 함수.
import { addDays } from './dates';
import { IV } from './srs';
import type { Concept, State } from './types';

export interface Side { desc: string; answer: string; alias: string[] }
/** data/pairs.json: 서로 다른 카드의 헷갈리는 짝 */
export interface CuratedPair { id: string; concepts: string[]; a: Side; b: Side; diff: string }
/** 문제 하나 = 설명 1개 이상 → 용어 입력 */
export interface Pair { id: string; concepts: string[]; sides: Side[]; note: { label: string; text: string } }
/** r 맞힌 횟수, w 틀린 횟수, ok 마지막에 맞혔는가 */
export interface PairRec { r: number; w: number; ok: boolean }
export type PairLog = Record<string, PairRec>;

/** 카드마다 하나 + 헷갈리는 짝 */
export function buildPairs(concepts: Concept[], terms: Record<string, Side[]>, curated: CuratedPair[]): Pair[] {
  return [
    ...concepts.filter(c => terms[c.id]).map(c => ({ id: c.id, concepts: [c.id], sides: terms[c.id], note: { label: '시험 포인트', text: c.examPoint } })),
    ...curated.map(p => ({ id: p.id, concepts: p.concepts, sides: [p.a, p.b], note: { label: '차이', text: p.diff } })),
  ];
}

/** 오늘 공부한(답한) 개념 + 오늘 복습할 개념 */
export function todayConcepts(concepts: Concept[], st: State, today: string): Set<string> {
  return new Set(concepts.filter(c => c.questions.some(q => {
    const p = st.p[q.id];
    return !!p && (p.d <= today || p.d === addDays(today, p.b > 0 ? IV[p.b - 1] : 1));
  })).map(c => c.id));
}

export const PAIRS_PER_SESSION = 5;

/** 띄어쓰기·대소문자·괄호·가운뎃점·하이픈은 무시 */
export const norm = (s: string): string => s.toLowerCase().replace(/[\s()[\]·.\-_'"]/g, '');
export const isCorrect = (input: string, side: Side): boolean =>
  [side.answer, ...side.alias].some(x => norm(x) === norm(input));

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
/** 초성 힌트: "초기하분포" → "ㅊㄱㅎㅂㅍ". 한글이 아닌 글자는 그대로 */
export const chosung = (s: string): string =>
  [...s].map(ch => {
    const i = ch.charCodeAt(0) - 0xac00;
    return i >= 0 && i < 11172 ? CHO[Math.floor(i / 588)] : ch;
  }).join('');

/** 배운 개념으로만 이뤄진 짝 */
export const openPairs = (pairs: Pair[], seen: Record<string, 1>): Pair[] => pairs.filter(p => p.concepts.every(c => seen[c]));

/** 마지막에 틀린 것 → 오늘 학습·복습한 개념 → 나머지. 같은 묶음 안에서는 덜 푼 것 먼저 */
export function pickPairs(open: Pair[], log: PairLog, rng: () => number, today: Set<string> = new Set(), n = PAIRS_PER_SESSION): Pair[] {
  const group = (p: Pair) => (log[p.id] && !log[p.id].ok ? 0 : p.concepts.some(c => today.has(c)) ? 1 : 2);
  const tries = (p: Pair) => (log[p.id] ? log[p.id].r + log[p.id].w : 0);
  return open.map(p => ({ p, g: group(p), k: tries(p), t: rng() })).sort((x, y) => x.g - y.g || x.k - y.k || x.t - y.t).slice(0, n).map(x => x.p);
}

export function recordPair(log: PairLog, id: string, ok: boolean): PairLog {
  const x = log[id] ?? { r: 0, w: 0, ok };
  return { ...log, [id]: { r: x.r + (ok ? 1 : 0), w: x.w + (ok ? 0 : 1), ok } };
}

/** 두 기록 합치기: 짝마다 더 많이 푼 쪽 */
export function mergePairLog(a: PairLog, b: PairLog): PairLog {
  const out = { ...a };
  for (const [id, x] of Object.entries(b)) if (!out[id] || x.r + x.w > out[id].r + out[id].w) out[id] = x;
  return out;
}
