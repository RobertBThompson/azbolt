<script>
	/**
	 * F2 Capture — a sphered jot, waiting under Task it.
	 *
	 * Third of a jot's stages. It is filed (who it is for, which sphere)
	 * and waits for what is done next: make it a task, or set it aside as
	 * needing none. Either takes it out of the queue; it is still found
	 * under the person or organization it is for. Where it is filed can
	 * be changed, and it can be deleted.
	 *
	 * A jot not yet sphered opens Sphere it instead.
	 */
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn, Delete, Note, Row, SectionHead } from '$lib/kit';
	import { clear, drop, jotOf, kept } from '$lib/jots.svelte.js';
	import { sphereOf } from '$lib/spheres.svelte.js';

	let { data } = $props();

	const id = $page.params.id ?? '';
	const found = /** @type {NonNullable<ReturnType<typeof jotOf>>} */ (jotOf(id));
	const jot = { ...found };
	onMount(() => {
		if (!found.sphered) goto(`/jot/${id}/sphere`, { replaceState: true });
	});
	const org = $derived(data.orgs.data.find((o) => o.id === jot.organization) ?? null);
	const whose = $derived(org ? (org.self ? 'You' : org.name) : 'Nobody chosen');
	const where = $derived(jot.sphere ? sphereOf(jot.sphere).label : 'no sphere chosen');

	let busy = $state(false);
	let fault = $state('');

	async function setAside() {
		busy = true;
		fault = '';
		try {
			await clear(id);
			await goto('/', { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Task it · Chief</title></svelte:head>

<Screen back="/">
	<blockquote class="jot edged">
		<p>{jot.text}</p>
		<span class="said">Your words, kept exactly · thrown {jot.thrown}</span>
	</blockquote>

	<SectionHead label="Filed for" t="warm" />
	<Row
		title={whose}
		meta={where}
		href={org ? (org.person ? `/people/${org.person}` : `/organizations/${org.id}`) : null}
		swatch={jot.sphere ? sphereOf(jot.sphere).swatch : ''}
		trailing="›"
	/>
	<Btn primary={false} label="Change who or which sphere" href="/jot/{id}/sphere" />

	<SectionHead label="What comes next" t="warm" />
	<Btn t="warm" label="Task it" href="/work/tasks/new?jot={id}" />
	<Btn
		primary={false}
		label={busy ? 'Saving…' : 'No task needed: keep it on record'}
		onclick={setAside}
		disabled={busy}
	/>
	{#if fault}<Blank>{fault}</Blank>{/if}

	<Delete
		what="this jot"
		warn="Your words go with it."
		label="Delete this jot"
		ondelete={async () => {
			await drop(id);
			await goto('/', { replaceState: true });
		}}
	/>

	<Note>
		{#if kept()}
			Either way it leaves the queue and stays under {org?.self ? 'your own organization' : whose},
			on
			{org?.person ? 'their' : 'its'} page.
		{:else}
			You are not signed in, so this is not kept: the jot is here for this visit only.
		{/if}
	</Note>
</Screen>

<style>
	.jot {
		margin: 0;
		background: var(--glass);
		border-radius: var(--r-md);
		padding: 14px 16px 14px 20px;
		border: 1px solid var(--glass-line);
		box-shadow: var(--glass-shadow);
		--edge-ink: var(--tone-clay);
	}
	.jot p {
		margin: 0 0 5px;
		font-family: var(--font-display);
		font-size: 19px;
		line-height: 1.35;
		color: var(--ink);
		font-weight: 600;
	}
	.said {
		font-family: var(--font-label);
		font-size: 13px;
		letter-spacing: 0.05em;
		color: var(--ink-3);
		font-weight: 600;
	}
</style>
