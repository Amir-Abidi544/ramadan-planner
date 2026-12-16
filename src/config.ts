/** Public URL of the deployed site (used for canonical URLs, Open Graph and the sitemap). */
export const SITE_URL = 'https://ramadan-planner.pages.dev';

/**
 * Public source repository, shown in the footer when set.
 * TODO: set it after creating the GitHub repository, e.g. 'https://github.com/<user>/ramadan-planner'.
 */
export const REPO_URL = '';

/**
 * Digits used in the Arabic interface and PDF.
 * 'latn' = 0123456789 (usual in Tunisia and the Maghreb), 'arab' = ٠١٢٣٤٥٦٧٨٩.
 */
export const ARABIC_DIGITS: 'latn' | 'arab' = 'latn';

export const LANGS = ['fr', 'ar', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'fr';
