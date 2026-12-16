import { fullPlanSchema, type Plan } from './planSchema';
import { INITIAL_TASBEEH, parseTasbeeh, type TasbeehState } from './tasbeeh';

/** Everything stays in this browser's localStorage. Nothing is ever sent anywhere. */

const PLAN_KEY = 'rp:plan:v1';
const PROGRESS_PREFIX = 'rp:progress:v1:';

export type Progress = Record<string, true>;

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const s = window.localStorage;
    const probe = '__rp_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function storageAvailable(): boolean {
  return storage() !== null;
}

export function savePlan(plan: Plan): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(PLAN_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function loadPlan(): Plan | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(PLAN_KEY);
    if (!raw) return null;
    const parsed = fullPlanSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Short stable id for a plan (FNV-1a), so each plan keeps its own progress. */
export function planId(plan: Plan): string {
  // Ramadan plans keep the id they had before periods existed, so their progress is kept.
  const period = plan.period === 'ramadan' ? [] : [plan.period, plan.days];
  const key = JSON.stringify([
    ...period,
    plan.mode,
    plan.startDate,
    [...plan.goals].sort(),
    plan.khatmas,
    plan.bufferDays,
    plan.children.map((c) => c.age),
  ]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function progressKey(day: number, itemId: string): string {
  return `${day}|${itemId}`;
}

export function loadProgress(id: string): Progress {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(PROGRESS_PREFIX + id);
    const data: unknown = raw ? JSON.parse(raw) : {};
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    const out: Progress = {};
    for (const [k, v] of Object.entries(data)) if (v === true) out[k] = true;
    return out;
  } catch {
    return {};
  }
}

export function saveProgress(id: string, progress: Progress): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(PROGRESS_PREFIX + id, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(id: string): void {
  storage()?.removeItem(PROGRESS_PREFIX + id);
}

const TASBEEH_KEY = 'rp:tasbeeh:v1';

export function loadTasbeeh(): TasbeehState {
  const s = storage();
  if (!s) return INITIAL_TASBEEH;
  try {
    const raw = s.getItem(TASBEEH_KEY);
    return raw ? parseTasbeeh(JSON.parse(raw)) : INITIAL_TASBEEH;
  } catch {
    return INITIAL_TASBEEH;
  }
}

export function saveTasbeeh(state: TasbeehState): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(TASBEEH_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

const NOTES_PREFIX = 'rp:notes:v1:';
export const NOTE_MAX = 500;

/** Private notes of a plan, by day number. */
export type Notes = Record<number, string>;

export function loadNotes(id: string): Notes {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(NOTES_PREFIX + id);
    const data: unknown = raw ? JSON.parse(raw) : {};
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
    const out: Notes = {};
    for (const [k, v] of Object.entries(data)) {
      const day = Number(k);
      if (Number.isInteger(day) && day > 0 && typeof v === 'string' && v.trim()) {
        out[day] = v.slice(0, NOTE_MAX);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveNotes(id: string, notes: Notes): boolean {
  const s = storage();
  if (!s) return false;
  try {
    const clean: Notes = {};
    for (const [k, v] of Object.entries(notes)) if (v.trim()) clean[Number(k)] = v;
    s.setItem(NOTES_PREFIX + id, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
