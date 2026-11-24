import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 1,
  fullyParallel: true,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    // JUnit output lets Azure Pipelines' PublishTestResults task ingest results in CI
    ...(process.env.CI ? [['junit', { outputFile: 'reports/junit-results.xml' }] as const] : []),
  ],
  use: {
    // Base URL loaded from .env or defaults to Casey dev gateway
    baseURL: process.env.BASE_URL ?? 'https://dev.esl.caseys.io/casgatewayapi',
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'API Tests',
      testMatch: ['**/*.spec.ts', '**/*.test.ts'],
      use: {
        extraHTTPHeaders: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      },
    },
  ],
});
