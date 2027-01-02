import { constants, setPriority } from 'node:os';
import { defineConfig } from '@playwright/test';

// The browsers draw every scene on the processor. On a computer that someone is using, they get what is left of it.
if (!process.env.CI) setPriority(constants.priority.PRIORITY_BELOW_NORMAL);

export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '*.spec.ts',
  reporter: 'list',
  workers: process.env.CI ? undefined : 2,
});
