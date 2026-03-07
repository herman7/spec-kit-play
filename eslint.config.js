export default [
  {
    files: ['src/**/*.js', 'server/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    rules: {
      'no-unused-vars': 'error',
      'no-console': 'warn',
      complexity: ['error', 10],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
];
