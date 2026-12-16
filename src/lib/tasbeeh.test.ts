import { describe, expect, it } from 'vitest';
import {
  INITIAL_TASBEEH,
  increment,
  parseTasbeeh,
  reset,
  setTarget,
  undo,
  viewOf,
  type TasbeehState,
} from './tasbeeh';

const tap = (s: TasbeehState, n: number) => {
  let out = s;
  for (let i = 0; i < n; i++) out = increment(out);
  return out;
};

describe('viewOf', () => {
  it('starts at zero', () => {
    expect(viewOf(INITIAL_TASBEEH)).toEqual({
      count: 0,
      rounds: 0,
      progress: 0,
      roundComplete: false,
    });
  });

  it('counts inside a round', () => {
    const v = viewOf({ total: 10, target: 33 });
    expect(v).toMatchObject({ count: 10, rounds: 0, roundComplete: false });
    expect(v.progress).toBeCloseTo(10 / 33);
  });

  it('shows the full target when a round is just complete', () => {
    expect(viewOf({ total: 33, target: 33 })).toEqual({
      count: 33,
      rounds: 1,
      progress: 1,
      roundComplete: true,
    });
  });

  it('starts the next round at 1 after a completed round', () => {
    expect(viewOf({ total: 34, target: 33 })).toMatchObject({
      count: 1,
      rounds: 1,
      roundComplete: false,
    });
    expect(viewOf({ total: 99, target: 33 })).toMatchObject({ count: 33, rounds: 3 });
  });

  it('works for 99 and 100', () => {
    expect(viewOf({ total: 99, target: 99 })).toMatchObject({ rounds: 1, roundComplete: true });
    expect(viewOf({ total: 250, target: 100 })).toMatchObject({ count: 50, rounds: 2 });
  });

  it('counts freely without a target', () => {
    expect(viewOf({ total: 1234, target: null })).toEqual({
      count: 1234,
      rounds: 0,
      progress: 0,
      roundComplete: false,
    });
  });
});

describe('actions', () => {
  it('increments, undoes and never goes below zero', () => {
    const s = tap(INITIAL_TASBEEH, 3);
    expect(s.total).toBe(3);
    expect(undo(s).total).toBe(2);
    expect(undo(INITIAL_TASBEEH).total).toBe(0);
  });

  it('undo steps back from a completed round into the previous one', () => {
    const s = undo(tap(INITIAL_TASBEEH, 33));
    expect(viewOf(s)).toMatchObject({ count: 32, rounds: 0, roundComplete: false });
  });

  it('reset keeps the settings', () => {
    const s = reset({ total: 50, target: 99, label: 'x', vibrate: false });
    expect(s).toEqual({ total: 0, target: 99, label: 'x', vibrate: false });
  });

  it('changing the target restarts the count, keeping the same target does not', () => {
    const s = { ...INITIAL_TASBEEH, total: 40 };
    expect(setTarget(s, 100)).toMatchObject({ total: 0, target: 100 });
    expect(setTarget(s, 33)).toBe(s);
    expect(setTarget(s, null)).toMatchObject({ total: 0, target: null });
  });
});

describe('parseTasbeeh', () => {
  it('accepts a valid saved state', () => {
    const s = { total: 12, target: 100, label: 'Mon dhikr', vibrate: false };
    expect(parseTasbeeh(s)).toEqual(s);
  });

  it('falls back to the initial state for anything else', () => {
    expect(parseTasbeeh(null)).toEqual(INITIAL_TASBEEH);
    expect(parseTasbeeh({ total: -1, target: 33, label: '', vibrate: true })).toEqual(
      INITIAL_TASBEEH,
    );
    expect(parseTasbeeh({ total: 1, target: 50, label: '', vibrate: true })).toEqual(
      INITIAL_TASBEEH,
    );
    expect(parseTasbeeh({ total: 1.5, target: 33, label: '', vibrate: true })).toEqual(
      INITIAL_TASBEEH,
    );
  });
});
