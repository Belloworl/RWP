import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // config.ts читает окружение при импорте; база в юнит-тестах не используется
    env: {
      JWT_SECRET: 'unit-test-secret-0123456789',
      DATABASE_URL: 'postgres://unused:unused@127.0.0.1:1/unused',
      DEMO_RESET_TOKENS: 'true',
    },
  },
});
