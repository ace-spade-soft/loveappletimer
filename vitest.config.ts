import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' },
      },
      {
        // Parses the generated dist/ output; run after `npm run build`.
        test: { name: 'seo', include: ['tests/integration/seo/**/*.test.ts'], environment: 'node' },
      },
    ],
  },
});
