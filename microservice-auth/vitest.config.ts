import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        include: ['test/**/*.test.ts'],
        setupFiles: ['test/setup.ts'],
        restoreMocks: true,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'lcov'],
            include: ['src/**/*.ts'],
            // Pure type declarations (no runtime code) are the only exclusion
            exclude: ['src/entities/**'],
            thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
        },
    },
});
