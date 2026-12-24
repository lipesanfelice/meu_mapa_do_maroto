import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'app', include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'], css: true } },
      // Precisa do Supabase local ligado; roda só com `npm run test:banco`.
      { test: { name: 'banco', include: ['supabase/testes/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 } },
    ],
  },
})
