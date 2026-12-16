import { fullPlanSchema, type Plan } from './planSchema';

/**
 * Share links keep the plan in the URL fragment (#p=...). Browsers never send the fragment
 * to the server, so the choices stay between the people who share the link.
 * First names and the planner name are left out unless the user asks for them.
 */

const VERSION = 1;
export const HASH_KEY = 'p';

interface Compact {
  v: number;
  m: 'a' | 'f';
  n?: string;
  c: Array<[string, number]>;
  s: string;
  /** Present only for another period: 'c' and its number of days. Absent means Ramadan. */
  r?: 'c';
  d?: number;
  g: string[];
  k: number;
  b: number;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  const b64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodePlan(plan: Plan, options: { includeNames: boolean }): string {
  const compact: Compact = {
    v: VERSION,
    m: plan.mode === 'family' ? 'f' : 'a',
    c:
      plan.mode === 'family'
        ? plan.children.map((c) => [options.includeNames ? c.name : '', c.age])
        : [],
    s: plan.startDate,
    g: plan.goals,
    k: plan.khatmas,
    b: plan.bufferDays,
  };
  if (plan.period === 'custom') {
    compact.r = 'c';
    compact.d = plan.days;
  }
  if (options.includeNames && plan.plannerName.trim()) compact.n = plan.plannerName.trim();
  return toBase64Url(JSON.stringify(compact));
}

/** Decodes and validates a shared plan. Returns null for anything invalid. */
export function decodePlan(value: string): Plan | null {
  if (!value || value.length > 4000) return null;
  let data: unknown;
  try {
    data = JSON.parse(fromBase64Url(value));
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const c = data as Partial<Compact>;
  if (c.v !== VERSION || !Array.isArray(c.c)) return null;

  const names = c.c.map((entry) =>
    Array.isArray(entry) && typeof entry[0] === 'string' ? entry[0] : '',
  );
  const candidate = {
    mode: c.m === 'f' ? 'family' : 'adult',
    plannerName: typeof c.n === 'string' ? c.n : '',
    // Names may be empty when they were left out: validate with a stand-in, restore after.
    children: c.c.map((entry, i) => ({
      name: names[i] || 'x',
      age: Array.isArray(entry) ? entry[1] : undefined,
    })),
    period: c.r === 'c' ? 'custom' : 'ramadan',
    days: c.r === 'c' ? c.d : undefined,
    startDate: c.s,
    goals: c.g,
    khatmas: c.k,
    bufferDays: c.b,
  };
  const parsed = fullPlanSchema.safeParse(candidate);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    children: parsed.data.children.map((child, i) => ({ ...child, name: names[i]?.trim() ?? '' })),
  };
}

export function buildShareUrl(
  base: string,
  plan: Plan,
  options: { includeNames: boolean },
): string {
  return `${base}#${HASH_KEY}=${encodePlan(plan, options)}`;
}

/** Reads a plan from a location hash such as "#p=eyJ2Ijox...". */
export function planFromHash(hash: string): Plan | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const value = params.get(HASH_KEY);
  return value ? decodePlan(value) : null;
}
