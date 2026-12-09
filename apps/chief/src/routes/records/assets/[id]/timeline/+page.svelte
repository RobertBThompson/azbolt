<script>
	/**
	 * Assets — timeline.
	 * Everything that has happened to this one asset, newest first. The
	 * same events, across every asset, are the Activity feed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import { PageHead, Row, Btn, Blank } from '$lib/kit';
	import { page } from '$app/stores';
	import { events } from '$lib/assets.js';

	const id = $derived($page.params.id ?? '');
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const a = $derived(data.asset);
	const history = $derived(events(id));
</script>

<svelte:head><title>Timeline · Chief</title></svelte:head>

<Screen back="/records/assets/{id}" nav={false}>
	<PageHead eyebrow={a.name} title="Timeline" />
	{#each history as h (h.key)}
		<Row t="warm" title={h.line || h.type} meta={showDays(h.when)} />
	{:else}
		<Blank>Nothing recorded yet.</Blank>
	{/each}
	<Btn t="ai" primary={false} href="/jot" label="Jot a timeline update" />
</Screen>
