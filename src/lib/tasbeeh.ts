import { z } from 'zod';

/** Round sizes offered by the counter. `null` means counting without a round. */
export const TASBEEH_TARGETS = [33, 99, 100] as const;

export const tasbeehStateSchema = z.object({
  /** Every tap since the last reset. Rounds and the in-round count are derived from it. */
  total: z.number().int().min(0).max(1_000_000),
  target: z.union([z.literal(33), z.literal(99), z.literal(100), z.null()]),
  /** What the person is reciting, typed by them or picked from verified phrases. Never leaves the device. */
  label: z.string().max(80),
  vibrate: z.boolean(),
});

export type TasbeehState = z.infer<typeof tasbeehStateSchema>;
export type TasbeehTarget = TasbeehState['target'];

export const INITIAL_TASBEEH: TasbeehState = { total: 0, target: 33, label: '', vibrate: true };

export interface TasbeehView {
  /** Count shown in the circle: 1…target, then target again when a round is complete. */
  count: number;
  /** Completed rounds. */
  rounds: number;
  /** 0…1, how far the current round is. 1 when a round has just been completed. */
  progress: number;
  /** True right after the tap that completed a round. */
  roundComplete: boolean;
}

export function viewOf({ total, target }: Pick<TasbeehState, 'total' | 'target'>): TasbeehView {
  if (target === null) return { count: total, rounds: 0, progress: 0, roundComplete: false };
  const rounds = Math.floor(total / target);
  const rest = total % target;
  const roundComplete = total > 0 && rest === 0;
  const count = roundComplete ? target : rest;
  return { count, rounds, progress: count / target, roundComplete };
}

export function increment(state: TasbeehState): TasbeehState {
  return { ...state, total: Math.min(state.total + 1, 1_000_000) };
}

export function undo(state: TasbeehState): TasbeehState {
  return { ...state, total: Math.max(state.total - 1, 0) };
}

export function reset(state: TasbeehState): TasbeehState {
  return { ...state, total: 0 };
}

/**
 * Changing the round size starts a fresh count: a total of 40 means one finished round
 * of 33, but nothing meaningful for 99, so keeping it would only confuse.
 */
export function setTarget(state: TasbeehState, target: TasbeehTarget): TasbeehState {
  return state.target === target ? state : { ...state, target, total: 0 };
}

export function parseTasbeeh(raw: unknown): TasbeehState {
  const parsed = tasbeehStateSchema.safeParse(raw);
  return parsed.success ? parsed.data : INITIAL_TASBEEH;
}
