import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        threads: false,
        sequence: { concurrent: false },
        setupFiles: ['./test/setup.ts'],
    },
});

