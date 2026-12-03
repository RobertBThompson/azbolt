<script>
	/**
	 * A new Rule, Level 1: a short must or must-not. No organization,
	 * endeavor, or task is asked for here.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Tabs } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { addLifeRule } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';

	let title = $state('');
	let kindAt = $state(0);
	let saving = $state(false);
	const KINDS = /** @type {const} */ (['do', 'dont']);

	async function create() {
		if (!title.trim() || saving) return;
		saving = true;
		const id = await addLifeRule({ title: title.trim(), kind: KINDS[kindAt] });
		saving = false;
		if (id) goto(returnTo($page.url, `/work/rules/${id}`));
	}
</script>

<svelte:head><title>New rule · Chief</title></svelte:head>

<Screen
	back={returnTo($page.url, '/work/rules')}
	backLabel={crumbLabel(returnTo($page.url, '/work/rules'), 'Back to Rules')}
	nav={false}
>
	<Banner
		t="cool"
		title="Write the rule"
		meta="A must, or a must-not. You can tie it to organizations and follow through after it exists."
	/>
	<Field label="The rule" placeholder="For example: Pay taxes on time" bind:value={title} required />
	<Tabs items={['Must', 'Must not']} active={kindAt} onpick={(i) => (kindAt = i)} />
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn t="cool" label={saving ? 'Saving…' : 'Create rule'} onclick={create} disabled={!title.trim() || saving} />
</Screen>
