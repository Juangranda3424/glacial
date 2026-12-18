import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default defineConfig((env) =>
  mergeConfig(
    viteConfig(env),
    defineConfig({
      test: {
        environment: 'jsdom',
        globals: false,
        include: ['tests/**/*.test.ts'],
        setupFiles: ['tests/setup.ts'],
        restoreMocks: true,
        unstubGlobals: true,
        unstubEnvs: true,
        coverage: {
          provider: 'v8',
          include: ['src/**/*.{ts,vue}'],
          exclude: ['src/**/*.d.ts'],
          reporter: ['text', 'html', 'lcov'],
          reportsDirectory: 'coverage',
          thresholds: {
            lines: 100,
            functions: 100,
            branches: 100,
            statements: 100,
          },
        },
      },
    }),
  ),
);
