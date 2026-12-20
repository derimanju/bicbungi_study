// 학습 세션을 아티팩트 데이터베이스(db)에도 저장한다 — docs/SPEC.md 3.
// 경로: sessions/<세션 id>  (규칙: 읽기·쓰기 모두 owner만. 공개 페이지 방문자는 못 읽고 못 씀)
// db를 쓸 수 없는 곳(로컬 실행, 로그아웃, 소유자 아님)에서는 조용히 건너뛰고 localStorage 기록만 남는다.
import type { StudySession } from './session';

export const COLLECTION = 'sessions';
export const SYNCED_KEY = 'bdq-sessions-synced-v1';

/** 세션 내용이 바뀌었는지 알기 위한 표시 (마지막 활동 시각 + 문제 수) */
export const stamp = (s: StudySession): string => `${s.endedAtMs ?? s.openedAtMs}:${s.answered}:${s.newConcepts}`;

/** 아직 올리지 않았거나 올린 뒤 바뀐 세션 id들 (오래된 것부터) */
export function pendingIds(all: Record<string, StudySession>, synced: Record<string, string>): string[] {
  return Object.keys(all).sort().filter(id => synced[id] !== stamp(all[id]));
}

interface DocRef { set(data: unknown): Promise<unknown> }
interface Db { doc(path: string): DocRef }
interface ClaudeRuntime { use(name: string): Promise<unknown> }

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
