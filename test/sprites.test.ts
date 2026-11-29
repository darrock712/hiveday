import { describe, expect, it } from 'vitest';
import { PALETTE, SPRITES, icon } from '../src/ui/sprites.ts';

describe('sprites', () => {
  for (const [name, rows] of Object.entries(SPRITES)) {
    it(`${name} is 16x16 and only uses palette colours`, () => {
      expect(rows).toHaveLength(16);
      for (const row of rows) {
        expect(row).toHaveLength(16);
        for (const ch of row) expect(ch === '.' || ch in PALETTE).toBe(true);
      }
    });
  }
  it('renders as crisp svg', () => {
    expect(icon('hive')).toContain('crispEdges');
  });
});
