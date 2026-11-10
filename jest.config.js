/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
  collectCoverageFrom: ['src/rules/**/*.ts', '!src/rules/**/*.test.ts'],
  coverageThreshold: {
    'src/rules/**/*.ts': { statements: 90, branches: 85, functions: 90, lines: 90 },
  },
};
