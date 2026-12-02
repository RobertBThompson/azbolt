<script>
	/**
	 * Push a paragraph of a plan out into work: UX Level 4 (Robert, "UX
	 * Levels", 2 Dec).
	 *
	 * "When I look at a paragraph in the business plan, at some point I
	 * will want to push that to an endeavor or create an asset which will
	 * begin to get acted upon." It goes to an organization — you, My
	 * Household, or another holding organization in the sphere — never to
	 * the sphere itself ("An asset or endeavor should only go to an
	 * organization").
	 *
	 * Three things: endeavor or asset, its name (the paragraph's first
	 * sentence, editable), and whose it is (yours to start). An endeavor
	 * keeps the paragraph as its outcome and starts as Now; an asset is
	 * held wholly by the organization chosen. Either points back at the
	 * plan. Saving returns to the plan with what was pushed ringed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note, Seg, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { pushToAsset, pushToEndeavor, selfOrganization } from '$lib/pb.js';
	import { reopenBook } from '$lib/book.svelte.js';
	import { PLAN_SECTIONS, nameFrom, paragraphs } from '$lib/plans.js';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import { work, load } from '$lib/work.svelte.js';

	let { data } = $props();

	const key = page.params.key ?? '';
	// svelte-ignore state_referenced_locally
	const plan = data.plan;
	const back = `/sphere/${key}/plans/${plan.id}`;
	const sec =
		PLAN_SECTIONS.find((x) => x.key === page.url.searchParams.get('s')) ?? PLAN_SECTIONS[0];
	const para = paragraphs(plan[sec.key])[Number(page.url.searchParams.get('p') ?? 0)] ?? '';

	const KINDS = ['Endeavor', 'Asset'];
	let kind = $state(0);
	let name = $state(nameFrom(para));

	/* You first, then the organizations in the plan's sphere, then the rest. */
	const choices = $derived(
		[...work.orgs]
			.sort(
				(a, b) =>
					Number(b.self) - Number(a.self) ||
					Number((b.spheres ?? []).includes(plan.sphere)) -
						Number((a.spheres ?? []).includes(plan.sphere)) ||
					a.name.localeCompare(b.name)
			)
			.map((o) => ({
				value: o.id,
				label: o.self
					? `${o.name} · you`
					: (o.spheres ?? []).includes(plan.sphere)
						? o.name
						: `${o.name} · not in ${sphereOf(plan.sphere).label}`
			}))
	);
	// svelte-ignore state_referenced_locally
	let organization = $state(work.orgs.find((o) => o.self)?.id ?? '');

	let busy = $state(false);
	let fault = $state('');

	async function push() {
		if (!name.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			const whose = organization || (await selfOrganization())?.id;
			if (!whose) throw new Error('Choose whose it is.');
			let made = '';
			if (KINDS[kind] === 'Endeavor') {
				made = (await pushToEndeavor(plan.id, { name, paragraph: para, organization: whose })).id;
				await load();
			} else {
				made = await pushToAsset(plan.id, { name, organization: whose });
				await reopenBook();
			}
			await goto(`${back}?pushed=${made}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Push it out · Chief</title></svelte:head>

<Screen {back}>
	<header class="who">
		<p class="kind">{plan.title} · {sec.heading}</p>
		<h1>Push it out</h1>
	</header>
	<blockquote class="para edged">{para}</blockquote>

	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			push();
		}}
	>
		<Seg t="cool" label="Make it" items={KINDS} bind:active={kind} />
		<Field label="Name" bind:value={name} required />
		<Select label="Whose it is" options={choices} bind:value={organization} placeholder="Choose" />
		{#if fault}<Alert title="Not pushed" meta={fault} />{/if}
		<Btn
			t="cool"
			type="submit"
			label={busy ? 'Pushing…' : `Make the ${KINDS[kind].toLowerCase()}`}
			disabled={!name.trim() || busy}
		/>
	</form>
	<Note>
		{KINDS[kind] === 'Endeavor'
			? 'It starts as Now, with this paragraph as what will be true. Its tasks are added on the endeavor.'
			: 'It is held wholly by the organization chosen. Its value and category are set on its own page.'}
		Either way it points back at this plan.
	</Note>
</Screen>

<style>
	.who {
		padding: 2px 2px 0;
	}
	.who .kind {
		margin: 0 0 4px;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--on-field-2);
	}
	.who h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 29px;
		line-height: 1.12;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.para {
		margin: 0;
		padding: 12px 14px 12px 18px;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		font-size: 16px;
		line-height: 1.5;
		color: var(--ink);
		white-space: pre-line;
		--edge-ink: var(--tone-clay);
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
