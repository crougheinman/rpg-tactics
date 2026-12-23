import { describe, expect, it } from 'vitest';
import { nextBead, spentRow } from './title';

describe('the title page cord', () => {
  it('arrow keys walk the beads and wrap at both ends', () => {
    expect([0, 1, 2].map(i => nextBead(i, 3, 'ArrowRight'))).toEqual([1, 2, 0]);
    expect([0, 1, 2].map(i => nextBead(i, 3, 'ArrowLeft'))).toEqual([2, 0, 1]);
    expect([nextBead(0, 2, 'ArrowDown'), nextBead(0, 2, 'ArrowUp')]).toEqual([1, 1]);
  });
  it('leaves every other key alone', () => expect(['Enter', ' ', 'Tab', 'm'].map(k => nextBead(0, 3, k))).toEqual([null, null, null, null]));
  it('always shows four beads, the spent ones first', () => {
    expect(spentRow(0)).toEqual([false, false, false, false]);
    expect(spentRow(2)).toEqual([true, true, false, false]);
    expect(spentRow(5)).toEqual([true, true, true, true]);
  });
});
