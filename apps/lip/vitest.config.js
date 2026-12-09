import { defineConfig } from 'vitest/config';

// Pure logic only (src/lib/**/*.test.js): no Svelte compile, no DOM.
export default defineConfig({
	test: { include: ['src/**/*.test.js'], environment: 'node' }
});
