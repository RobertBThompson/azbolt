<script>
	/**
	 * TEMPORARY. The one link to the bulk-import page. It sits in
	 * Settings › Your data (design audit F05/M10), not on Home, so the
	 * daily first action stays the thought composer.
	 * To remove the feature: delete this file, src/routes/import/,
	 * src/lib/bulk-import.js, src/lib/csv-import.js and csv-import.test.js,
	 * and the <ImportLink /> line (plus its import) in
	 * src/routes/settings/account/data/+page.svelte.
	 * To hide it without deleting: set SHOW_BULK_IMPORT to false.
	 */
	import { Row } from '$lib/kit';

	const SHOW_BULK_IMPORT = true;
</script>

{#if SHOW_BULK_IMPORT}
	<Row href="/import" title="CSV files, every section" meta="The older importer: many files at once, for test data" trailing="›" />
{/if}
