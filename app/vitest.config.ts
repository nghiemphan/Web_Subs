import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // Các test dùng chung một cơ sở dữ liệu nên chạy tuần tự.
  test: { fileParallelism: false, globalSetup: './tests/global-setup.ts', env: {
    DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://lantoa:lantoa@localhost:5432/lantoa_test',
    REDIS_URL: process.env.TEST_REDIS_URL || 'redis://localhost:6379/1',
    APP_SECRET: 'test-secret-chi-dung-khi-test-0123456789', SEPAY_WEBHOOK_SECRET: 'test-sepay-secret' } }
});
