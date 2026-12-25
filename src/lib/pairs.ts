// 짝 용어 입력 (주관식) — docs/SPEC.md 2.10. 순수 함수.
export interface Side { desc: string; answer: string; alias: string[] }
export interface Pair { id: string; concepts: string[]; a: Side; b: Side; diff: string }
/** r 맞힌 횟수, w 틀린 횟수, ok 마지막에 맞혔는가 */
export interface PairRec { r: number; w: number; ok: boolean }
export type PairLog = Record<string, PairRec>;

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

/** 마지막에 틀린 짝 → 안 풀어 본 짝 → 덜 푼 짝 순 (같으면 무작위) */
export function pickPairs(open: Pair[], log: PairLog, rng: () => number, n = PAIRS_PER_SESSION): Pair[] {
  const rank = (p: Pair) => {
    const x = log[p.id];
    return !x ? 1 : !x.ok ? 0 : 1 + x.r + x.w;
  };
  return open.map(p => ({ p, k: rank(p), t: rng() })).sort((x, y) => x.k - y.k || x.t - y.t).slice(0, n).map(x => x.p);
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
