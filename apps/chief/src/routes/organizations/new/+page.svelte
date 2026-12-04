<script>
	/**
	 * F1 Directory — D8 Add organization.
	 * This creates the one Directory record every other branch links to.
	 * Entity type stays optional and explanatory; ownership, people and
	 * proof are added only after it exists.
	 *
	 * An organization is one of the two things that carry spheres
	 * (decision 16): its endeavors, tasks and assets are in the spheres
	 * picked here. Signed in, it is stored; otherwise nothing is.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Field, Btn, Note, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { ORG_TYPES } from '$lib/orgtypes.js';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status } from '$lib/state.svelte.js';
	import { addOrganization } from '$lib/live.js';

	let name = $state('');
	let code = $state('B');
	let blurb = $state('');
	/** @type {string[]} */
	let spheres = $state(shell.sphere === 'all' ? [] : [shell.sphere]);
	let saving = $state(false);
	// From outside your world (a lender, a payee): kept out of the front views (wave 20).
	let outside = $state(false);
	const live = status.source === 'live';
	const types = Object.values(ORG_TYPES).map((t) => ({ value: t.code, label: `${t.code} · ${t.name}` }));

	/** @param {string} key */
	const toggle = (key) => (spheres = spheres.includes(key) ? spheres.filter((k) => k !== key) : [...spheres, key]);

	async function create() {
		if (!name.trim() || saving) return;
		if (!live) return goto(returnTo($page.url, '/organizations'));
		saving = true;
		const id = await addOrganization({ name: name.trim(), code, blurb: blurb.trim(), spheres: outside ? [] : spheres, outside });
		saving = false;
		if (id) goto(returnTo($page.url, `/organizations/${id}`));
	}
</script>

<svelte:head><title>Add organization · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/organizations')} backLabel={crumbLabel(returnTo($page.url, '/organizations'), 'Back to Organizations')} nav={false}>
	<Banner
		t="cool"
		title="Start with what it is for"
		meta="Structure and records can be attached after it exists."
	/>
	<Field label="Name" placeholder="Organization name" hint="The name people will recognize." bind:value={name} />
	<Select label="Type" options={types} bind:value={code} />
	<Field label="What does it do" placeholder="One sentence is enough" hint="One sentence is enough." bind:value={blurb} />
	<button type="button" class="outside" aria-pressed={outside} onclick={() => (outside = !outside)}>
		<span class="box" aria-hidden="true">{outside ? '✓' : ''}</span>
		<span>
			<b>Outside organization</b>
			<span class="hint">A lender, a payee or a company you only deal with. Kept out of your Organizations list and spheres unless you ask to see it.</span>
		</span>
	</button>
	{#if !outside}
	<p class="lbl">Spheres it works in</p>
	<div class="grid" role="group" aria-label="Spheres it works in">
		{#each shell.spheres as key (key)}
			<button type="button" class="pick" class:on={spheres.includes(key)} aria-pressed={spheres.includes(key)} onclick={() => toggle(key)}>
				<span class="sw" style="background:{sphereOf(key).swatch}"></span>{sphereOf(key).name}
			</button>
		{/each}
	</div>
	{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn t="cool" label={saving ? 'Saving…' : 'Create organization'} onclick={create} disabled={!name.trim() || saving} />
	{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
</Screen>

<style>
	.outside {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		min-height: var(--tap-min);
		padding: 12px 14px;
		border-radius: 14px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		text-align: left;
		color: var(--ink);
		cursor: pointer;
	}
	.outside[aria-pressed='true'] {
		box-shadow: inset 0 0 0 2px var(--tone-cool);
	}
	.box {
		flex: none;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		margin-top: 1px;
		border-radius: 6px;
		border: 1.5px solid var(--tone-cool);
		color: var(--tone-cool);
		font-size: 14px;
	}
	.hint {
		display: block;
		margin-top: 2px;
		font-size: 13.5px;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.lbl {
		margin: 4px 0 0;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.05em;
		color: var(--on-field-2);
		text-transform: uppercase;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: var(--tap-min);
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		font-size: 15px;
		color: var(--ink-2);
		cursor: pointer;
	}
	.pick.on {
		color: var(--ink);
		font-weight: 700;
		box-shadow: inset 0 0 0 1.5px var(--ink-3);
	}
	.sw {
		width: 11px;
		height: 11px;
		border-radius: 50%;
	}
</style>
