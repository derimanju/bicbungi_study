// 간격 반복 (문제 단위) — docs/SPEC.md 2.3
import { addDays } from './dates';
import type { Concept, QProgress, State } from './types';

export const IV = [1, 3, 7, 14] as const;
export const MAX_BOX = IV.length; // 4

export const newProgress = (t: string): QProgress => ({ b: 0, d: t, r: 0, w: 0 });

/**
 * 답 하나를 반영한 새 기록을 돌려준다.
 * practice=true(무한 연습)면 r/w만 올리고 b·d는 그대로.
 */
export function applyAnswer(prev: QProgress | undefined, ok: boolean, t: string, practice = false): QProgress {
  const p = { ...(prev ?? newProgress(t)) };
  if (practice) {
    if (ok) p.r++;
    else p.w++;
    return p;
  }
  if (ok) {
    p.r++;
    p.b = Math.min(p.b + 1, MAX_BOX);
    p.d = addDays(t, IV[p.b - 1]);
  } else {
    p.w++;
    p.b = 0;
    p.d = addDays(t, 1);
  }
  return p;
}

/** 객관식에서 틀렸을 때: 그 개념의 첫 OX를 내일 복습에 넣는다 */
export function scheduleTomorrow(prev: QProgress | undefined, t: string): QProgress {
  const p = { ...(prev ?? newProgress(t)) };
  p.b = 0;
  p.d = addDays(t, 1);
  return p;
}

/** 다음 복습까지 며칠인지 (정답 뒤 안내용) */
export const nextInterval = (p: QProgress): number => (p.b > 0 ? IV[p.b - 1] : 1);

export const allQuestionIds = (concepts: Concept[]): string[] => concepts.flatMap(c => c.questions.map(q => q.id));

export const dueIds = (st: State, ids: string[], t: string): string[] => ids.filter(id => st.p[id] && st.p[id].d <= t);
export const weakIds = (st: State, ids: string[]): string[] => ids.filter(id => st.p[id] && st.p[id].b === 0);
