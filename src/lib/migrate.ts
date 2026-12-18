// 시제품 진도(bdq-v1, 문제 id c{i}q{j}) → 새 id(c001-q1) 변환 (docs/SPEC.md 4)
import { emptyState, type Concept, type State } from './types';

const OLD_Q = /^c(\d+)q(\d+)$/; // 새 id(c001-q1)와 겹치지 않음
const OLD_C = /^c(0|[1-9]\d*)$/; // 앞자리 0 없음: c0~c11 (새 id c001과 구분)

/** 시제품에 있던 개념 수. 새 카드는 처음부터 새 id만 쓰므로 변환 대상이 아니다. */
export const PROTOTYPE_CONCEPTS = 12;

/** 시제품 id → 새 id 변환 맵 (문제·개념 모두) */
export function buildIdMap(concepts: Concept[]): Record<string, string> {
  const map: Record<string, string> = {};
  concepts.slice(0, PROTOTYPE_CONCEPTS).forEach((c, i) => {
    map['c' + i] = c.id;
    c.questions.forEach((q, j) => (map[`c${i}q${j}`] = q.id));
  });
  return map;
}

export const isLegacy = (st: State): boolean =>
  Object.keys(st.p).some(k => OLD_Q.test(k)) || Object.keys(st.seen).some(k => OLD_C.test(k));

/** 이전 형식이면 id를 바꾼 새 상태를 돌려준다. 맵에 없는 id는 버린다. */
export function migrateState(raw: unknown, concepts: Concept[]): State {
  const st = normalize(raw);
  if (!isLegacy(st)) return st;
  const map = buildIdMap(concepts);
  const known = new Set(concepts.map(c => c.id));
  const out = emptyState();
  for (const [k, v] of Object.entries(st.p)) {
    const id = OLD_Q.test(k) ? map[k] : k;
    if (id) out.p[id] = v;
  }
  for (const k of Object.keys(st.seen)) {
    const id = known.has(k) ? k : OLD_C.test(k) ? map[k] : k;
    if (id) out.seen[id] = 1;
  }
  out.log = st.log;
  return out;
}

/** 저장된 값을 안전하게 State로 */
export function normalize(raw: unknown): State {
  const s = raw as Partial<State> | null;
  if (!s || typeof s !== 'object' || !s.p || typeof s.p !== 'object') return emptyState();
  return { p: { ...s.p }, seen: { ...(s.seen ?? {}) }, log: { ...(s.log ?? {}) } };
}
