import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // Replica-set spin-up + binary download can be slow on first run.
    hookTimeout: 120000,
    testTimeout: 30000,
    // DB-backed tests share one in-memory Mongo; run serially to avoid clashes.
    fileParallelism: false,
    // Env for boot-time validation (config/env.js). The real Mongo URI comes
    // from the in-memory server at runtime; this value just satisfies the schema.
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
      JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-chars-long-xx',
      JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-chars-long-x',
      CLIENT_URL: 'http://localhost:5173',
    },
  },
});
