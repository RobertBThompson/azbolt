<script>
	/**
	 * B3 Work — W3 New endeavor.
	 * Three inputs, and where it belongs. The second is phrased as a
	 * question about the future because "description" produces a title
	 * restated. Dates, people and assets are deliberately absent: an
	 * endeavor that exists and is vague beats one never created because it
	 * asked nine questions.
	 *
	 * Every endeavor belongs to one organization (decision 16), and stays
	 * there: its tasks are that organization's.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Field, Btn, Select, Tabs, SphereTags } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { currentBook, orgSpheres } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { addEndeavor } from '$lib/live.js';

	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const orgOptions = Object.entries(ORGS).map(([value, o]) => ({ value, label: o.name }));
	const asked = $page.url.searchParams.get('org') ?? '';

	let name = $state('');
	let outcome = $state('');
	let org = $state(Object.hasOwn(ORGS, asked) ? asked : (book.chief ?? ''));
	let when = $state(0);
	let saving = $state(false);
	const STATES = /** @type {const} */ (['now', 'soon', 'later']);
	const spheres = $derived(org ? orgSpheres(org, book) : []);

	async function create() {
		if (!name.trim() || !org || saving) return;
		saving = true;
		const id = await addEndeavor({ name, org, outcome, state: STATES[when] });
		saving = false;
		if (id) goto(returnTo($page.url, `/work/endeavors/${id}`));
	}
</script>

<svelte:head><title>New endeavor · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/work/endeavors')} backLabel={crumbLabel(returnTo($page.url, '/work/endeavors'), 'Back to Endeavors')} nav={false}>
	<Banner
		t="cool"
		title="Start with the outcome"
		meta="Everything else can be added once it exists."
	/>
	<Field label="Name" placeholder="Short working title" bind:value={name} />
	<Field label="What will be true when this succeeds" placeholder="One sentence" bind:value={outcome} />
	<Select label="Organization" options={orgOptions} bind:value={org} placeholder="Choose one" />
	{#if spheres.length}<SphereTags keys={spheres} size="sm" />{/if}
	<Tabs items={['Now', 'Soon', 'Later']} active={when} onpick={(i) => (when = i)} />
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn
		t="cool"
		label={saving ? 'Saving…' : 'Create endeavor'}
		onclick={create}
		disabled={!name.trim() || !org || saving}
	/>
</Screen>
