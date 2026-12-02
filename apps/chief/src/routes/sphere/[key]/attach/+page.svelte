<script>
	/**
	 * Attach an organization or a person to a sphere.
	 *
	 * UX Level 2 for a sphere (Robert, "UX Levels", 2 Dec): "Attach
	 * organizations (the 100% children)." Everyone not yet in it is listed,
	 * people first, then organizations, you among them; one tap attaches
	 * and goes back to the sphere with them ringed. A person is attached
	 * through their own organization, which keeps the person in step.
	 *
	 * Someone not on file yet is added from People, or with "Add someone
	 * new" on the sphere's page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Blank, Btn, PageHead, SectionHead, TypeBadge } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { updateOrganization } from '$lib/pb.js';
	import { kept, sphereOf } from '$lib/spheres.svelte.js';
	import { work, load } from '$lib/work.svelte.js';

	const key = $derived(page.params.key ?? '');
	const s = $derived(sphereOf(key));
	const out = $derived(
		[...work.orgs]
			.filter((o) => !(o.spheres ?? []).includes(key))
			.sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name))
	);
	const persons = $derived(out.filter((o) => o.person));
	const bodies = $derived(out.filter((o) => !o.person));

	let busy = $state('');
	let fault = $state('');

	/** @param {import('$lib/work.js').WorkOrg} o */
	async function attach(o) {
		if (busy) return;
		busy = o.id;
		fault = '';
		try {
			await updateOrganization(o.id, { spheres: [...(o.spheres ?? []), key] });
			await load();
			await goto(`/sphere/${key}?added=${o.id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = '';
		}
	}
</script>

{#snippet pick(/** @type {import('$lib/work.js').WorkOrg} */ o)}
	<button type="button" class="pick" disabled={!!busy} onclick={() => attach(o)}>
		<TypeBadge code={o.code} showName={false} />
		<span class="nm">{o.name}</span>
		<span class="act">{busy === o.id ? 'Attaching…' : o.self ? 'You · attach' : 'Attach'}</span>
	</button>
{/snippet}

<svelte:head><title>Attach to {s.label} · Chief</title></svelte:head>

<Screen back="/sphere/{key}">
	<PageHead eyebrow="Attach to {s.label}" title="Who belongs in {s.label}?" />
	{#if !kept()}
		<Blank>Sign in to attach your own. These spheres are stand-ins.</Blank>
	{:else}
		{#if fault}<Alert title="Not attached" meta={fault} />{/if}

		<SectionHead label="People" count={persons.length} />
		{#each persons as o (o.id)}
			{@render pick(o)}
		{:else}
			<Blank>Everyone on file is already in {s.label}.</Blank>
		{/each}

		<SectionHead label="Organizations" count={bodies.length} />
		{#each bodies as o (o.id)}
			{@render pick(o)}
		{:else}
			<Blank>Every organization on file is already in {s.label}.</Blank>
		{/each}

		<Btn primary={false} label="Add a new organization" href="/organizations/new?sphere={key}" />
		<Btn primary={false} label="Add a new person" href="/people/add?sphere={key}" />
	{/if}
</Screen>

<style>
	.pick {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--tap-min);
		padding: 10px 16px;
		text-align: left;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 6px 14px -6px rgba(30, 20, 90, 0.5);
		font-family: inherit;
		color: var(--ink);
		cursor: pointer;
	}
	.pick:disabled {
		cursor: default;
		opacity: 0.75;
	}
	.pick:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	.nm {
		flex: 1;
		min-width: 0;
		font-family: var(--font-display);
		font-size: 17px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.act {
		flex: none;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 700;
		color: var(--tone-cool);
	}
</style>
