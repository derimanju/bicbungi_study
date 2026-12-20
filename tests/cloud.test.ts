import { describe, expect, it } from 'vitest';
import { pendingIds, stamp } from '../src/lib/cloud';
import { newSession, recordEvent } from '../src/lib/session';

describe('세션 db 동기화 대상', () => {
  const a = newSession(Date.UTC(2026, 11, 19, 1), 'aaaa');
  const b = newSession(Date.UTC(2026, 11, 20, 1), 'bbbb');
  it('안 올린 세션은 모두 대상, 오래된 것부터', () => {
    expect(pendingIds({ [b.id]: b.data, [a.id]: a.data }, {})).toEqual([a.id, b.id]);
  });
  it('올린 뒤 바뀌지 않았으면 빼고, 바뀌면 다시 올린다', () => {
    const synced = { [a.id]: stamp(a.data) };
    expect(pendingIds({ [a.id]: a.data }, synced)).toEqual([]);
    const a2 = recordEvent(a.data, { k: 'q', subject: '2과목', ok: true }, a.data.openedAtMs + 60e3);
    expect(pendingIds({ [a.id]: a2 }, synced)).toEqual([a.id]);
  });
});
