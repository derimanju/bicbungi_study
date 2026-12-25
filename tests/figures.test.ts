import { describe, expect, it } from 'vitest';
import { concepts } from '../src/lib/data';
import { figure, figureIds } from '../src/lib/figures';

describe('개념 그래프', () => {
  it('모두 있는 2과목 카드이고, 좌표가 깨지지 않는다', () => {
    const ids = new Map(concepts.map(c => [c.id, c.subject]));
    for (const id of figureIds) {
      const f = figure(id)!;
      expect(ids.get(id), id).toBe(2);
      expect(f.svg, id).not.toMatch(/NaN|Infinity|undefined/);
      expect(f.cap.length, id).toBeGreaterThan(10);
    }
  });
  it('그림이 없는 카드는 null', () => expect(figure('c001')).toBeNull());
});
