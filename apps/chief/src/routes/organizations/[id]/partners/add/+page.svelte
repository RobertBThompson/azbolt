<script>
	/**
	 * Add an owner or a manager to an organization (stakes and sight,
	 * step 3).
	 *
	 * Robert, 2 Dec: "Shares doesn't mean control … Managers control
	 * endeavors and task, owners get the benefits from assets." So the
	 * two are asked for separately:
	 *
	 * - **Owner**: who, and how many of its shares. An organization is
	 *   split into its own number of shares: Household Group's six
	 *   partners hold one of six each, exactly a sixth.
	 * - **Manager**: who, and over what: the whole organization, or one of
	 *   its endeavors (Child2 leads Down Stairs).
	 *
	 * It reads back as a sentence, and the three rules are checked before
	 * saving, with the reason said: shares never past the whole, no loops,
	 * nothing owning or managing itself. Saving returns to the
	 * organization with the new link ringed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note, PageHead, Seg, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { LINKS, ORGS } from '$lib/assets.js';
	import { reopenBook } from '$lib/book.svelte.js';
	import { createOwnership, updateOrganization } from '$lib/pb.js';
	import {
		USUAL_SHARES,
		partnerProblem,
		shareLine,
		sharesTaken,
		totalProblem
	} from '$lib/partners.js';
	import { today } from '$lib/today.js';
	import { work } from '$lib/work.svelte.js';

	let { data } = $props();
	// svelte-ignore state_referenced_locally
	const org = data.org;
	const back = `/organizations/${org.id}`;

	const ROLES = /** @type {const} */ (['Owner', 'Manager']);
	let kind = $state(page.url.searchParams.get('role') === 'Manager' ? 1 : 0);
	const role = $derived(ROLES[kind]);

	/* You first, then people, then other organizations; never itself. */
	const choices = $derived(
		work.orgs
			.filter((o) => o.id !== org.id)
			.sort(
				(a, b) =>
					Number(b.self) - Number(a.self) ||
					Number(!!b.person) - Number(!!a.person) ||
					a.name.localeCompare(b.name)
			)
			.map((o) => ({
				value: o.id,
				label: o.self ? `${o.name} · you` : o.person ? o.name : `${o.name} · organization`
			}))
	);
	let who = $state('');
	const whoName = $derived(work.orgs.find((o) => o.id === who)?.name ?? 'They');

	/* Shares: its own split if it has one; a first owner starts at 100. */
	const taken = sharesTaken(org.id, LINKS);
	let totalText = $state(String(org.units || (taken ? USUAL_SHARES : 100)));
	let unitsText = $state('1');
	const total = $derived(Number(totalText));
	const units = $derived(Number(unitsText));

	/* Over what a manager decides. */
	const over = $derived(
		work.endeavors
			.filter((e) => e.organization === org.id && e.stage !== 'Done')
			.map((e) => ({ value: e.id, label: `${e.name} only` }))
	);
	let endeavor = $state('');

	const problem = $derived(
		!who
			? null
			: role === 'Owner'
				? (totalProblem(org.id, total, LINKS) ??
					partnerProblem(
						{ holder: who, held: org.id, role, units, total, endeavor: '' },
						LINKS,
						ORGS
					))
				: partnerProblem({ holder: who, held: org.id, role, endeavor }, LINKS, ORGS)
	);
	const sentence = $derived(
		!who
			? ''
			: role === 'Owner'
				? `${whoName} would hold ${shareLine(units || 0, total || 1)} of ${org.name}.`
				: `${whoName} would decide for ${
						endeavor
							? (over.find((o) => o.value === endeavor)?.label ?? '').replace(/ only$/, '')
							: org.name
					}${endeavor ? `, one endeavor of ${org.name}` : ', the whole of it'}.`
	);

	let busy = $state(false);
	let fault = $state('');

	async function save() {
		if (!who || problem || busy) return;
		busy = true;
		fault = '';
		try {
			if (role === 'Owner' && total !== (org.units || USUAL_SHARES)) {
				await updateOrganization(org.id, { units: total });
			}
			const id = await createOwnership(
				{ cls: 'organization', id: who },
				{ cls: 'organization', id: org.id },
				role,
				role === 'Owner' ? units : null,
				today(),
				role === 'Manager' ? endeavor : ''
			);
			await reopenBook();
			await goto(`${back}?added=${id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Add an owner or manager · Chief</title></svelte:head>

<Screen {back}>
	<PageHead
		eyebrow={org.name}
		title={role === 'Owner' ? 'Who owns part of it?' : 'Who decides for it?'}
	/>
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			save();
		}}
	>
		<Seg t="cool" label="Add" items={['An owner', 'A manager']} bind:active={kind} />
		<Select label="Who" options={choices} bind:value={who} placeholder="Choose" />
		{#if role === 'Owner'}
			<Field label="Split into how many shares in all" type="money" bind:value={totalText} />
			<Field label="Shares for {who ? whoName : 'them'}" type="money" bind:value={unitsText} />
			<p class="hint">
				{taken
					? `${taken} of its ${org.units || USUAL_SHARES} shares are held already.`
					: 'Nobody holds a share yet. Six equal partners: 6 in all, 1 each.'}
			</p>
		{:else}
			<Select
				label="Over"
				options={over}
				bind:value={endeavor}
				placeholder="The whole organization"
			/>
		{/if}
		{#if sentence && !problem}<p class="say">{sentence}</p>{/if}
		{#if problem}<Alert title="Not like that" meta={problem} />{/if}
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn
			t="cool"
			type="submit"
			label={busy ? 'Saving…' : role === 'Owner' ? 'Add the owner' : 'Add the manager'}
			disabled={!who || !!problem || busy}
		/>
	</form>
	<Note>
		Owning is the benefit of what it holds, and its losses. Managing is deciding: its endeavors, its
		tasks, and what happens to its assets. One does not bring the other.
	</Note>
</Screen>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.hint {
		margin: -4px 2px 0;
		font-size: 14px;
		line-height: 1.4;
		color: var(--on-field-2);
	}
	.say {
		margin: 0;
		padding: 11px 14px;
		border-radius: var(--r-md);
		background: var(--glass);
		border: 1px solid var(--glass-line);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 600;
		color: var(--ink);
	}
</style>
