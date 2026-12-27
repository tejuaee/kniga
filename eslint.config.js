import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: ['dist/', 'coverage/', 'data/', 'graphify-out/', 'docs/design/', 'node_modules/'],
  },
  js.configs.recommended,

  // Shared rules
  {
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-console': 'off',
      'object-shorthand': 'error',
    },
  },

  // API server and scripts (Node)
  {
    files: ['server/**/*.js', 'api/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node, ecmaVersion: 2023, sourceType: 'module' },
  },

  // Web app (browser, React)
  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      globals: globals.browser,
      ecmaVersion: 2023,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off', // props are typed with JSDoc and checked by tsc
      'react/no-unescaped-entities': 'off',
      // New in react-hooks 7. It flags the "clear the old data, then fetch" effect every data page uses
      // when its route id changes. Kept visible as a warning until those effects are refactored.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },

  // Frontend tests (Vitest)
  {
    files: ['src/**/*.test.{js,jsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },

  prettier,
];
