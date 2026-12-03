<script>
	/**
	 * B2 Today — T4 Opportunity.
	 * The suggestion can be checked without trusting a summary. Evidence is
	 * read-only, and the only write is an explicit action the user chooses
	 * after seeing why Chief noticed it.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, Btn } from '$lib/kit';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	// The load has already refused an id Chief did not notice.
	const o = $derived(data.opportunity);
</script>

<svelte:head><title>Opportunity · Chief</title></svelte:head>

<Screen back="/opportunities" nav={false}>
	<Banner t="cool" title={o.title} meta={o.detail} />
	<Row t="cool" href={o.evidence.href} title="Evidence" meta={o.evidence.meta} trailing="↗" />
	<Row t="cool" href={o.related.href} title="Related work" meta={o.related.meta} trailing="↗" />
	<Row t="cool" title="Confidence" meta={o.confidence} trailing="Why" />
	<Btn t="cool" label={o.action} />
	<Btn primary={false} href="/opportunities" label="Dismiss with a reason" />
</Screen>
