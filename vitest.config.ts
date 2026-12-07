import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

const bench = process.env['PIXFECT_BENCH'] === '1';

export default defineConfig({
  test: {
    projects: bench
      ? [
          {
            test: {
              name: 'bench',
              environment: 'node',
              include: ['tests/bench/**/*.test.ts'],
              testTimeout: 600_000,
            },
          },
        ]
      : [
          {
            test: {
              name: 'node',
              environment: 'node',
              include: ['tests/unit/core/**/*.test.ts', 'tests/integration/**/*.test.ts'],
            },
          },
          {
            plugins: [react()],
            define: { __APP_VERSION__: JSON.stringify(version) },
            test: {
              name: 'renderer',
              environment: 'jsdom',
              include: ['tests/unit/renderer/**/*.test.{ts,tsx}'],
              setupFiles: ['tests/unit/renderer/setup.ts'],
            },
          },
        ],
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**/*.ts',
        'src/cli/**/*.ts',
        'src/main/**/*.ts',
        'src/renderer/**/*.{ts,tsx}',
      ],
      exclude: [
        'src/cli/scan.ts',
        'src/main/index.ts',
        'src/main/window.ts',
        'src/renderer/main.tsx',
        'src/renderer/worker/processing.worker.ts',
        'src/renderer/app/imageCodec.ts',
        '**/*.d.ts',
      ],
      thresholds: { lines: 80, statements: 80 },
    },
  },
});
