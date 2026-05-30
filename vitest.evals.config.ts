/// <reference types="vitest" />
// =============================================================================
// vitest.evals.config.ts – separat konfig för LIVE-promptregressioner
// =============================================================================
// Hålls åtskild från den vanliga testsviten (vite.config.ts) så att `npm test`
// förblir snabbt, deterministiskt och gratis. Den här konfigen plockar bara upp
// evals/**/*.eval.ts och ger generösa timeouts eftersom varje fall gör flera
// riktiga API-anrop (kör prompten + domaren, ibland över flera turer).
//
// Kör: npm run test:prompts   (kräver riktig ANTHROPIC_API_KEY i env eller .env)
// =============================================================================

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['evals/**/*.eval.ts'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    // Sekventiellt för att inte spränga API-rate limits med parallella fall.
    fileParallelism: false
  }
});
