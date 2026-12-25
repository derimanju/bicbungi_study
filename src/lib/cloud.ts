// 학습 세션을 아티팩트 데이터베이스(db)에도 저장한다 — docs/SPEC.md 3.
// 경로: sessions/<세션 id>, 진도는 progress/main  (규칙: 읽기·쓰기 모두 owner만. 공개 페이지 방문자는 못 읽고 못 씀)
// db를 쓸 수 없는 곳(로컬 실행, 로그아웃, 소유자 아님)에서는 조용히 건너뛰고 localStorage 기록만 남는다.
import { normalize } from './migrate';
import type { PairLog } from './pairs';
import type { StudySession } from './session';
import type { State } from './types';

export const COLLECTION = 'sessions';
export const SYNCED_KEY = 'bdq-sessions-synced-v1';

/** 세션 내용이 바뀌었는지 알기 위한 표시 (마지막 활동 시각 + 문제 수) */
export const stamp = (s: StudySession): string => `${s.endedAtMs ?? s.openedAtMs}:${s.answered}:${s.newConcepts}`;

/** 아직 올리지 않았거나 올린 뒤 바뀐 세션 id들 (오래된 것부터) */
export function pendingIds(all: Record<string, StudySession>, synced: Record<string, string>): string[] {
  return Object.keys(all).sort().filter(id => synced[id] !== stamp(all[id]));
}

interface Snap { exists: boolean; data(): unknown }
interface DocRef { set(data: unknown): Promise<unknown>; get(): Promise<Snap> }
interface Db { doc(path: string): DocRef }
interface ClaudeRuntime { use(name: string): Promise<unknown> }

/** claude.ai 웹페이지(아티팩트)에서 열렸는가 — 이때만 클라우드 진도를 기다린다 */
export const hasRuntime = (): boolean => !!(globalThis as { claude?: ClaudeRuntime }).claude?.use;

let dbP: Promise<Db | null> | null = null;
function getDb(): Promise<Db | null> {
  if (!dbP) {
    const c = (globalThis as { claude?: ClaudeRuntime }).claude;
    dbP = c?.use ? c.use('db').then(d => (d as Db | null) ?? null, () => null) : Promise.resolve(null);
  }
  return dbP;
}

const readJson = <T>(k: string, d: T): T => {
  try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d; } catch { return d; }
};

let busy = false, again = false;
/** localStorage 세션 중 올라가지 않은 것을 하나씩 올린다 (동시에 한 번만 실행) */
export async function syncSessions(sessionsKey: string): Promise<void> {
  if (busy) { again = true; return; }
  busy = true;
  try {
    const db = await getDb();
    if (!db) return;
    do {
      again = false;
      const all = readJson<Record<string, StudySession>>(sessionsKey, {});
      const synced = readJson<Record<string, string>>(SYNCED_KEY, {});
      for (const id of pendingIds(all, synced)) {
        try { await db.doc(`${COLLECTION}/${id}`).set(all[id]); } catch { return; } // 권한 없음·오프라인 → 다음에 다시
        synced[id] = stamp(all[id]);
        for (const k of Object.keys(synced)) if (!all[k]) delete synced[k]; // 지워진 세션 표시 정리
        try { localStorage.setItem(SYNCED_KEY, JSON.stringify(synced)); } catch { /* 무시 */ }
      }
    } while (again);
  } finally { busy = false; }
}

// ── 진도 (progress/main) ─────────────────────────────
export const PROGRESS_DOC = 'progress/main';

/** 클라우드 진도 읽기. db를 못 쓰면 null, 아직 없으면 빈 진도가 아닌 'none' */
export async function loadProgress(): Promise<State | 'none' | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const snap = await db.doc(PROGRESS_DOC).get();
    if (!snap.exists) return 'none';
    const d = snap.data() as { state?: unknown } | null;
    return normalize(JSON.parse(JSON.stringify(d?.state ?? null))); // 읽은 값은 얼어 있어 복사해 쓴다
  } catch { return null; }
}

let pTimer: ReturnType<typeof setTimeout> | undefined, pBusy = false, pNext: State | null = null;
/** 진도 올리기 (1.5초 모아서, 동시에 한 번만). 클라우드 진도를 먼저 읽어 합친 뒤에만 부른다 */
export function saveProgress(st: State, now = false): void {
  pNext = JSON.parse(JSON.stringify(st)) as State;
  clearTimeout(pTimer);
  pTimer = setTimeout(() => void flushProgress(), now ? 0 : 1500);
}
async function flushProgress(): Promise<void> {
  if (pBusy || !pNext) return;
  pBusy = true;
  const st = pNext;
  pNext = null;
  try {
    const db = await getDb();
    if (db) await db.doc(PROGRESS_DOC).set({ state: st, savedAt: new Date().toISOString() });
  } catch { pNext ??= st; } // 실패하면 다음 저장 때 다시
  finally {
    pBusy = false;
    if (pNext) saveProgress(pNext);
  }
}

// ── 짝 용어 기록 (progress/pairs) ─────────────────────
const PAIRS_DOC = 'progress/pairs';
/** db를 못 쓰면 null, 아직 없으면 빈 기록 */
export async function loadPairLog(): Promise<PairLog | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const snap = await db.doc(PAIRS_DOC).get();
    if (!snap.exists) return {};
    const d = snap.data() as { log?: PairLog } | null;
    return JSON.parse(JSON.stringify(d?.log ?? {})) as PairLog;
  } catch { return null; }
}
export async function savePairLog(log: PairLog): Promise<void> {
  try { await (await getDb())?.doc(PAIRS_DOC).set({ log, savedAt: new Date().toISOString() }); } catch { /* 다음에 다시 */ }
}
