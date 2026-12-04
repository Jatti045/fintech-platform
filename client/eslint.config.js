// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    ignores: ['features/banking/plaidNativeBankLink.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['react-native-plaid-link-sdk', 'react-native-plaid-link-sdk/**'],
          message: 'Use the native banking adapter.',
        }],
      }],
      'no-restricted-syntax': ['error',
        {
          selector: "CallExpression[callee.name='require'] > Literal.arguments[value=/^react-native-plaid-link-sdk/]",
          message: 'Load the native banking SDK inside its adapter.',
        },
        {
          selector: "ImportExpression[source.value=/^react-native-plaid-link-sdk/]",
          message: 'Load the native banking SDK inside its adapter.',
        },
      ],
    },
  },
  {
    ignores: ['dist/*'],
  },
]);
