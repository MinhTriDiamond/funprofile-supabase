import { defineConfig } from 'vitest/config';
import base from '../../vitest.config';
export default defineConfig({
  ...base,
  test: { ...base.test, include: ['docs/gift-card-confetti-investigation-2026-12-12/lifecycle.test.tsx'] },
});
