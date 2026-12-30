// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
      // Last: turns off the stylistic rules Prettier owns, so the two never fight.
      prettier,
    ],
    processor: angular.processInlineTemplates,
    // Type information, for rules such as no-uncalled-signals that need to know what is a signal.
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      // The app is zoneless: a screen re-renders only when a signal it reads changes (or an input / event).
      // Plain fields set in a subscribe() callback leave the page stale, so state lives in signals and
      // every component is OnPush.
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-output-readonly': 'error',
      '@angular-eslint/no-uncalled-signals': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'smart'],
      // Days and times are the clinic's, wherever the reader is.
      'no-restricted-imports': [
        'error',
        { name: '@angular/common', importNames: ['DatePipe'], message: 'Use the `when` pipe.' },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/button-has-type': 'error',
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
      '@angular-eslint/template/no-any': 'error',
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      // Tests reach into components and fakes freely.
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
]);
