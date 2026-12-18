// 로컬 저장. 진도는 bdq-v2, 시제품(bdq-v1) 진도가 있으면 id를 바꿔 옮긴다(원본은 그대로 둠).
import { migrateState, normalize } from './migrate';
import type { StudySession } from './session';
import { emptyState, type Concept, type State } from './types';

export const LEGACY_KEY = 'bdq-v1';
export const KEY = 'bdq-v2';
export const SESSIONS_KEY = 'bdq-sessions-v1';
const MAX_SESSIONS = 500;

const read = (k: string): unknown => {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; }
};

export function loadState(concepts: Concept[]): State {
  const cur = read(KEY);
  if (cur) return normalize(cur);
  const legacy = read(LEGACY_KEY);
  if (legacy) {
    const st = migrateState(legacy, concepts);
    saveState(st);
    return st;
  }
  return emptyState();
}

export function saveState(st: State): void {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 저장 공간 부족 등 */ }
}

/** 세션 기록 저장 (지금은 이 기기에만. 클라우드 이전은 ROADMAP P1) */
export function saveSession(id: string, data: StudySession): void {
  const all = (read(SESSIONS_KEY) as Record<string, StudySession>) ?? {};
  all[id] = data;
  const ids = Object.keys(all).sort();
  for (const old of ids.slice(0, Math.max(0, ids.length - MAX_SESSIONS))) delete all[old];
  try { localStorage.setItem(SESSIONS_KEY, JSON.stringify(all)); } catch { /* 무시 */ }
}
