<script>
	/**
	 * F1 Directory - D2 Add a person.
	 * A manual form that stores a real person on the signed-in account.
	 * Importing from the device address book is not built yet, and is
	 * not faked with sample names.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Expander, Field, Note, Tabs } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status } from '$lib/state.svelte.js';
	import { addPerson } from '$lib/live.js';
	import { BRANCHES } from '$lib/personorg.js';

	let tab = $state(1);
	let first = $state('');
	let last = $state('');
	let role = $state('');
	let email = $state('');
	let phone = $state('');
	let cadence = $state('');
	let notes = $state('');
	/** @type {string[]} */
	let spheres = $state(/** @type {string[]} */ ([]));
	let saving = $state(false);
	const live = status.source === 'live';

	/** @param {string} key */
	const toggle = (key) => (spheres = spheres.includes(key) ? spheres.filter((k) => k !== key) : [...spheres, key]);

	async function create() {
		if (!first.trim() || saving) return;
		if (!live) return;
		saving = true;
		const id = await addPerson({
			first_name: first.trim(),
			last_name: last.trim(),
			role: role.trim(),
			email: email.trim(),
			phone: phone.trim(),
			cadence: cadence.trim(),
			notes: notes.trim(),
			spheres
		});
		saving = false;
		if (id) goto(returnTo($page.url, `/people/${id}`));
	}
</script>

<svelte:head><title>Add person - Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/people')} backLabel={crumbLabel(returnTo($page.url, '/people'), 'Back to People')} nav={false}>
	<Tabs items={['From contacts', 'Manually']} active={tab} onpick={(i) => (tab = i)} />
	{#if tab === 0}
		<Banner
			title="Not built yet"
			meta="Chief will ask for contacts on this screen, for the people you choose — never a whole address book. For now, add someone manually."
		/>
		<Btn t="cool" label="Add someone manually" onclick={() => (tab = 1)} />
	{:else}
		<Banner t="cool" title="Add a person" meta="Name is enough. Everything else can wait." />
		<Field label="First name" placeholder="First name" hint="Required." bind:value={first} required />
		<Field label="Last name" placeholder="Last name" hint="Optional." bind:value={last} />
		<Field label="Phone" type="tel" hint="Optional. For example: +1 555 0148." bind:value={phone} />
		<Field label="Email" type="email" placeholder="name@example.com" hint="Optional." bind:value={email} />
		<Note>
			Every person has two sides, made together: <b>{BRANCHES.contact.label}</b>, how you reach them, and
			<b>{BRANCHES.associate.label}</b>, a Person Org with the same name where tasks and assets are tied.
		</Note>
		<Expander label="Build it out" t="cool" lede="Role, how often you stay in touch, notes, and spheres can wait.">
			<Field label="Role or relationship" placeholder="For example: Operations lead" hint="For example: Operations lead, or Spouse." bind:value={role} />
			<Field label="Cadence" placeholder="For example: Weekly" hint="How often you mean to be in touch." bind:value={cadence} />
			<Field label="Private notes" lines={3} hint="Only you see these." bind:value={notes} />
			<p class="lbl">Spheres they belong in</p>
			<div class="grid" role="group" aria-label="Spheres they belong in">
				{#each shell.spheres as key (key)}
					<button type="button" class="pick" class:on={spheres.includes(key)} aria-pressed={spheres.includes(key)} onclick={() => toggle(key)}>
						<span class="sw" style="background:{sphereOf(key).swatch}"></span>{sphereOf(key).name}
					</button>
				{/each}
			</div>
		</Expander>
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn t="cool" label={saving ? 'Saving.' : 'Add person'} onclick={create} disabled={!first.trim() || saving || !live} />
		{#if !live}<Note>Sign in to store a person in your directory.</Note>{/if}
	{/if}
</Screen>

<style>
	.lbl {
		margin: 4px 0 0;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.05em;
		color: var(--ink-3);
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
