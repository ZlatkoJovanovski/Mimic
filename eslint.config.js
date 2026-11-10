// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'drizzle/*', '.expo/*'],
  },
  {
    // Rules logic must stay pure: no UI, platform or storage imports.
    files: ['src/rules/**/*.ts', 'src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', 'drizzle-orm*'],
              message: 'src/rules and src/domain must be pure TypeScript.',
            },
          ],
        },
      ],
    },
  },
]);
