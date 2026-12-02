<script>
	/**
	 * F2 Capture — Sphere It.
	 *
	 * Two choices, in order (Robert, 1 Dec): who it is for, a person or an
	 * organization, and then which of their spheres. "If I choose my wife,
	 * it will have church and family next, depending on what spheres I
	 * have her attached to." A person is an organization of their own,
	 * made with them, so people are offered here by name.
	 *
	 * The sphere offered is always one the person or organization is in.
	 * When they are in only one it is chosen already; when they are in
	 * none, or the one wanted is not theirs yet, any sphere can be chosen,
	 * and saving puts them in it too, so the jot never names a sphere its
	 * organization is not in.
	 *
	 * Saving returns Home, where the jot now waits under Task it, the
	 * queue for what is done next, ringed so it is plain where it went.
	 */
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn, Delete, Note, SectionHead, SourceNote, TypeBadge } from '$lib/kit';
	import { drop, jotOf, kept, place } from '$lib/jots.svelte.js';
	import { updateOrganization } from '$lib/pb.js';
	import { placeable, sphereOf } from '$lib/spheres.svelte.js';

	let { data } = $props();

	const id = $page.params.id ?? '';
	const found = /** @type {NonNullable<ReturnType<typeof jotOf>>} */ (jotOf(id));
	const jot = { text: found.text, thrown: found.thrown };
	const orgs = $derived(data.orgs.data);
	const you = $derived(orgs.filter((o) => o.self));
	const folk = $derived(orgs.filter((o) => !o.self && o.person));
	const bodies = $derived(orgs.filter((o) => !o.self && !o.person));

	/* Where it was filed before, when it is being changed; otherwise yours. */
	let org = $state(found.organization);
	$effect(() => {
		if (!org) org = orgs.find((o) => o.self)?.id ?? '';
	});
	const chosen = $derived(orgs.find((o) => o.id === org) ?? null);

	/* Its spheres first; the rest only when asked for, or when it has none. */
	const theirs = $derived(chosen?.spheres ?? []);
	const others = $derived(
		placeable()
			.map(([k]) => k)
			.filter((k) => k !== 'all' && !theirs.includes(k))
	);
	let more = $state(false);
	let sphere = $state(found.sphere);
	$effect(() => {
		/* A new choice of who resets the sphere, to theirs if they have one. */
		if (chosen && !theirs.includes(sphere) && !(more && others.includes(sphere)))
			sphere = theirs.length === 1 ? theirs[0] : '';
	});
	const adds = $derived(!!sphere && !theirs.includes(sphere));

	let busy = $state(false);
	let fault = $state('');

	async function keep() {
		if (!org || !sphere || !chosen) return;
		busy = true;
		fault = '';
		try {
			if (adds && kept()) await updateOrganization(org, { spheres: [...theirs, sphere] });
			await place(id, org, sphere);
			goto(`/?sphered=${id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Sphere it · Chief</title></svelte:head>

{#snippet pick(/** @type {import("$lib/pb.js").OrgRow} */ o)}
	<button
		type="button"
		class="pick"
		class:on={org === o.id}
		aria-pressed={org === o.id}
		onclick={() => {
			org = o.id;
			more = false;
		}}
	>
		<span class="top">
			{#if org === o.id}<span class="tick" aria-hidden="true">✓</span>{/if}
			<TypeBadge code={o.code} showName={false} />
			<span class="nm">{o.name}</span>
			{#if o.self}<span class="you">You</span>{/if}
		</span>
		{#if o.spheres.length}
			<span class="in"
				>In {o.spheres.map((/** @type {string} */ k) => sphereOf(k).label).join(', ')}</span
			>
		{/if}
	</button>
{/snippet}

{#snippet chip(/** @type {string} */ k)}
	<button
		type="button"
		class="chip"
		class:on={sphere === k}
		aria-pressed={sphere === k}
		onclick={() => (sphere = k)}
	>
		{#if sphere === k}<span class="tick" aria-hidden="true">✓</span>{:else}<span
				class="sw"
				style="background:{sphereOf(k).swatch}"
			></span>{/if}
		{sphereOf(k).name}
	</button>
{/snippet}

<Screen back="/">
	<blockquote class="jot edged">
		<p>{jot.text}</p>
		<span class="said">Your words, kept exactly · thrown {jot.thrown}</span>
	</blockquote>

	<SectionHead label="1 · Who is it for?" t="warm" />
	<div class="orgs">
		{#each you as o (o.id)}{@render pick(o)}{/each}
	</div>
	{#if folk.length}
		<p class="group">People</p>
		<div class="orgs">
			{#each folk as o (o.id)}{@render pick(o)}{/each}
		</div>
	{/if}
	{#if bodies.length}
		<p class="group">Organizations</p>
		<div class="orgs">
			{#each bodies as o (o.id)}{@render pick(o)}{/each}
		</div>
	{/if}
	{#if data.orgs.source !== 'live'}
		<SourceNote source={data.orgs.source} error={data.orgs.error} />
	{/if}

	{#if chosen}
		<SectionHead
			label="2 · Which of {chosen.self ? 'your' : `${chosen.name}'s`} spheres?"
			t="warm"
		/>
		<div class="chips">
			{#each theirs as k (k)}{@render chip(k)}{/each}
		</div>
		{#if !theirs.length}
			<p class="hint">
				{chosen.self ? 'You are' : `${chosen.name} is`} in no sphere yet. Choose one, and they go in it
				too.
			</p>
		{/if}
		{#if others.length}
			{#if theirs.length && !more}
				<button type="button" class="another" onclick={() => (more = true)}>Another sphere…</button>
			{:else}
				{#if theirs.length}<p class="group">Other spheres</p>{/if}
				<div class="chips">
					{#each others as k (k)}{@render chip(k)}{/each}
				</div>
			{/if}
		{/if}
		{#if adds}
			<p class="hint">
				Saving also puts {chosen.self ? 'you' : chosen.name} in {sphereOf(sphere).label}.
			</p>
		{/if}
	{/if}

	<div class="done">
		{#if fault}<Blank>{fault}</Blank>{/if}
		<Btn
			t="warm"
			label={busy ? 'Saving…' : 'Sphere it'}
			onclick={keep}
			disabled={busy || !org || !sphere}
		/>
		{#if !sphere && chosen}
			<p class="hint">Choose a sphere, then Sphere it.</p>
		{/if}
		<Delete
			what="this jot"
			warn="Your words go with it."
			label="Delete this jot"
			ondelete={async () => {
				await drop(id);
				await goto('/', { replaceState: true });
			}}
		/>
	</div>
	<Note>
		{#if kept()}
			A sphered jot waits under Task it on Home, the queue for what is done next. It is always found
			under the person or organization it is for.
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
	.group,
	.hint {
		margin: 2px 4px 0;
		font-size: 14px;
		color: var(--on-field-2, rgba(255, 255, 255, 0.86));
	}
	.group {
		font-family: var(--font-label);
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		font-size: 12px;
	}
	.orgs {
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
	.pick {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 5px;
		min-height: var(--tap-min);
		padding: 11px 16px;
		text-align: left;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: inherit;
		font-size: 16px;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 6px 14px -6px rgba(30, 20, 90, 0.5);
		font-weight: 500;
	}
	/* Chosen is filled solid with a tick, so it is plain at a glance
	   (Robert, 19 Nov: "barely highlighted"). */
	.pick.on,
	.chip.on {
		border-color: var(--tone-clay);
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0) 55%),
			linear-gradient(
				135deg,
				color-mix(in srgb, var(--tone-clay) 74%, #ffffff) 0%,
				var(--tone-clay) 100%
			);
		color: #fff;
		font-weight: 700;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.45),
			0 8px 16px -8px color-mix(in srgb, var(--tone-clay) 70%, transparent);
	}
	.pick.on .you,
	.pick.on .in {
		color: rgba(255, 255, 255, 0.88);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.nm {
		font-family: var(--font-display);
		font-size: 17px;
	}
	.in {
		font-size: 13px;
		color: var(--ink-3);
	}
	.you {
		margin-left: auto;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.1em;
		color: var(--ink-3);
	}
	.tick {
		font-weight: 800;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 42px;
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-label);
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.06em;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 5px 12px -6px rgba(30, 20, 90, 0.5);
	}
	.sw {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
	.another {
		align-self: flex-start;
		margin: 2px 4px 0;
		padding: 6px 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 15px;
		font-weight: 700;
		color: var(--on-field, #fff);
		text-decoration: underline;
		cursor: pointer;
	}
	.done {
		display: flex;
		flex-direction: column;
		gap: 9px;
		padding-top: 6px;
	}
</style>
