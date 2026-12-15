import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/**
 * Domain boundary (docs/functional decision D18): the functional (degrees) domain under src/functional/ uses only
 * shared infrastructure, and the rest of the app imports nothing from it (App.tsx is the bridge, plus the test
 * helpers). `up` is the relative prefix that leaves src/functional/ from the files the block applies to, so the
 * functional domain's own `logic/` and `app/` folders are not caught. The singing exercise of both domains shares the
 * neutral attempt modules (SP-4): `logic/attempt`, `logic/mic`, `logic/points`, `logic/singing` and `app/useSingAttempt`
 * (with `app/useMicFrames` and the shared components, which the rule never restricts).
 */
const functionalBoundary = (up) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          regex: `^${up}logic/(?!days$|settings$|attempt$|mic$|points$|singing$)`,
          message:
            'The functional domain imports no interval-domain logic: only logic/days, logic/settings and the neutral singing modules logic/attempt, logic/mic, logic/points and logic/singing.',
        },
        {
          regex: `^${up}app/(round|useLevelSuggestion|usePlayback|useSingRound|useIntervalTraining)$`,
          message: 'The functional domain imports no interval-domain hooks.',
        },
      ],
    },
  ],
});

const intervalBoundary = (logicOnly = false) => ({
  'no-restricted-imports': ['error', {
    patterns: [
      {
        regex: '(^|/)functional(/|$)',
        message: 'Only App.tsx and the test helpers may import from src/functional/ (decision D18).',
      },
      {
        regex: '(^|/)components(/|$)',
        message: 'Logic, audio and application hooks must not depend on view components.',
      },
      ...(logicOnly ? [
        { regex: '(^|/)app(/|$)', message: 'Pure logic must not import application hooks.' },
        { regex: '(^|/)audio(/(?!midi$)|$)', message: 'Pure logic may only use the audio/midi utility.' },
      ] : []),
    ],
  }],
});

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'playwright-report', 'test-results', 'blob-report'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  { files: ['src/functional/*.{ts,tsx}'], rules: functionalBoundary('(\\.\\./)+') },
  { files: ['src/functional/*/**/*.{ts,tsx}'], rules: functionalBoundary('(\\.\\./){2,}') },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/functional/**', 'src/App.tsx', 'src/test/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)functional/',
              message: 'Only App.tsx and the test helpers may import from src/functional/ (decision D18).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/{logic,audio,app}/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: intervalBoundary(),
  },
  {
    files: ['src/logic/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: intervalBoundary(true),
  },
  {
    files: ['scripts/**/*.{js,mjs}', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    // End-to-end tests run in Node; the functions they pass to the page use DOM globals.
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    // Playwright fixtures receive a `use` callback that is not React's `use` hook.
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
);
