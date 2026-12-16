import { ARABIC_DIGITS, DEFAULT_LANG, LANGS, type Lang } from '../config';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';

export { LANGS, DEFAULT_LANG, type Lang };

export type Dict = typeof fr;

// `satisfies` makes TypeScript fail if a translation file misses a key or changes a shape.
const dicts = { fr, ar, en } satisfies Record<Lang, Dict>;

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

export function t(lang: Lang): Dict {
  return dicts[lang];
}

export function dir(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

/** BCP 47 tag used for Intl formatting (number system forced for Arabic). */
export function localeTag(lang: Lang): string {
  if (lang === 'ar') return `ar-u-nu-${ARABIC_DIGITS}`;
  return lang === 'fr' ? 'fr-FR' : 'en-GB';
}

/** Value for <html lang> / hreflang. */
export function htmlLang(lang: Lang): string {
  return lang;
}

export function formatNumber(n: number, lang: Lang): string {
  return new Intl.NumberFormat(localeTag(lang), { useGrouping: false }).format(n);
}

export function formatDate(
  iso: string,
  lang: Lang,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return new Intl.DateTimeFormat(localeTag(lang), { ...options, timeZone: 'UTC' }).format(date);
}

/**
 * Replaces {placeholders} in a template. Numbers are formatted for the language,
 * so Arabic gets the configured digits everywhere.
 */
export function fmt(template: string, vars: Record<string, string | number>, lang: Lang): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = vars[key];
    if (value === undefined) return match;
    return typeof value === 'number' ? formatNumber(value, lang) : value;
  });
}

/** Plural forms keyed by Intl.PluralRules category ("one", "two", "few", "many", "other"). */
export type PluralForms = { one: string; other: string } & Partial<
  Record<'zero' | 'two' | 'few' | 'many', string>
>;

/**
 * Picks the right plural form for `n` (Arabic has six categories: 12 سنة, 5 سنوات, ختمتان…)
 * and fills `{var}` placeholders. `n` is also available as `{n}`.
 */
export function plural(
  forms: PluralForms,
  n: number,
  lang: Lang,
  vars: Record<string, string | number> = {},
): string {
  const category = new Intl.PluralRules(lang).select(n) as keyof PluralForms;
  const template = forms[category] ?? forms.other;
  return fmt(template, { n, ...vars }, lang);
}

/** Path of the same page in another language, e.g. /fr/privacy -> /ar/privacy. */
export function localizedPath(lang: Lang, page = ''): string {
  const clean = page.replace(/^\/+|\/+$/g, '');
  return clean ? `/${lang}/${clean}/` : `/${lang}/`;
}
