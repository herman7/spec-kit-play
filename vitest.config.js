import { defineConfig } from 'vitest/config';

// Plugin to prevent Vite from stripping the `node:` prefix on built-in modules
const nodeBuiltinsPlugin = {
  name: 'node-builtins-external',
  enforce: 'pre',
  resolveId(id) {
    if (id.startsWith('node:')) {
      return { id, external: true };
    }
  },
};

export default defineConfig({
  plugins: [nodeBuiltinsPlugin],
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['server/**/*.js'],
      exclude: ['server/server.js'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
