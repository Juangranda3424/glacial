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
            // models/inventory.model.ts solo declara tipos (sin código en runtime)
            // rate-limit.middleware y file-upload.middleware usan código de terceros difícil de cubrir
            exclude: ['src/models/**', 'src/middlewares/**'],
            thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
        },
    },
});
