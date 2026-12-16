import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import astro from 'eslint-plugin-astro';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Physical direction utilities break right-to-left layouts.
 * Use logical ones instead: ms-/me-, ps-/pe-, start-/end-, text-start/text-end,
 * border-s/border-e, rounded-s/rounded-e.
 */
const PHYSICAL_CLASS =
  /(^|\s|:)-?(ml|mr|pl|pr|left|right|border-l|border-r|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|scroll-ml|scroll-mr|float-left|float-right|text-left|text-right)(-|\s|$)/;
const message =
  'Use logical Tailwind utilities (ms-/me-, ps-/pe-, start-/end-, text-start/text-end) so RTL works.';

const noPhysicalClasses = [
  {
    selector: `JSXAttribute[name.name=/^(class|className)$/] Literal[value=${PHYSICAL_CLASS}]`,
    message,
  },
  {
    selector: `JSXAttribute[name.name=/^(class|className)$/] TemplateElement[value.raw=${PHYSICAL_CLASS}]`,
    message,
  },
];

export default defineConfig(
  {
    ignores: ['dist/', '.astro/', 'node_modules/', 'playwright-report/', 'test-results/'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-restricted-syntax': ['error', ...noPhysicalClasses],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
);
