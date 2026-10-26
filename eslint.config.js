// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// User-facing props that must come from i18n, never a string literal.
const TEXT_PROPS = 'accessibilityLabel|accessibilityHint|placeholder|title|label|aria-label';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*', 'supabase/functions/*'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Config plugins run in Node at prebuild time.
    files: ['modules/*/app.plugin.js'],
    languageOptions: { globals: { __dirname: 'readonly', require: 'readonly', module: 'writable' } },
  },
  {
    // "No hardcoded text": screens and components must render strings via t().
    files: ['app/**/*.tsx', 'src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/[A-Za-z]/]',
          message: 'Hardcoded UI text. Use t() from react-i18next.',
        },
        {
          selector: `JSXAttribute[name.name=/^(${TEXT_PROPS})$/] > Literal[value=/[A-Za-z]/]`,
          message: 'Hardcoded UI text in a prop. Use t() from react-i18next.',
        },
      ],
    },
  },
]);
