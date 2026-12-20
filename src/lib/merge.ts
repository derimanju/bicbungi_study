// 두 진도(이 기기 · 클라우드)를 합친다. 어느 쪽에서 공부했든 잃지 않게 "더 많이 한 쪽"을 고른다.
import type { State } from './types';

export function mergeState(a: State, b: State): State {
  const out: State = { p: { ...a.p }, seen: { ...a.seen, ...b.seen }, log: { ...a.log } };
  for (const [id, q] of Object.entries(b.p)) {
    const x = out.p[id];
    // 푼 횟수가 많은 쪽, 같으면 복습 단계가 높은 쪽
    if (!x || q.r + q.w > x.r + x.w || (q.r + q.w === x.r + x.w && q.b > x.b)) out.p[id] = q;
  }
  for (const [d, l] of Object.entries(b.log)) {
    const x = out.log[d];
    out.log[d] = x ? { n: Math.max(x.n, l.n), q: Math.max(x.q, l.q), done: (x.done || l.done) as 0 | 1 } : l;
  }
  return out;
}

export const sameState = (a: State, b: State): boolean => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
const sortKeys = (v: unknown): unknown =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys((v as Record<string, unknown>)[k])]))
    : v;
