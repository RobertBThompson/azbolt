import { defineConfig } from 'vitest/config';

// Unit tests for the rules in src/lib. Kept apart from vite.config.js so
// the SvelteKit and PWA plugins are not loaded to test plain functions.
export default defineConfig({
	test: {
		include: ['src/**/*.test.js'],
		environment: 'node'
	}
});
