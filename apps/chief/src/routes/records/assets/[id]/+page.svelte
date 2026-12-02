<script>
	/**
	 * Assets — one asset.
	 *
	 * The head answers the three things asked of anything owned: who
	 * holds it, what it is worth, and whether that can be shown. Under it
	 * the page is the record's five parts, in the order they are needed:
	 * the proof, the attributes, what is owed against it, what work it is
	 * tied to, and what has happened to it.
	 *
	 * Verified, Insured and Stored are read off the claims on file. They
	 * are never set by hand, so the word cannot outlive the evidence.
	 *
	 * Where it stands — Now, Soon or Later — is set here, under its name
	 * (Robert, 19 Nov). Done is letting it go, which is recorded as what
	 * happened to it, so it is not a fourth button. The work on it is the
	 * tasks that name it, open first.
	 *
	 * The one fixed money account cannot be deleted or let go; it says so
	 * where the delete would be.
	 *
	 * An asset counted in its own unit (step 4) says its count beside its
	 * value: "6 tokens · $600".
	 *
	 * Rises (step 5): a task done that adds to it waits here for the
	 * Chief's OK — "Add it" or "Not this time" — unless the asset is set to
	 * rise when done. The switch shows once a task says it adds to it.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import {
		PageHead,
		Chips,
		SphereTags,
		Alert,
		Banner,
		Row,
		SectionHead,
		Facts,
		Btn,
		Blank,
		Delete,
		Note,
		Seg
	} from '$lib/kit';
	import { work } from '$lib/work.svelte.js';
	import { inOrder } from '$lib/work.js';
	import { ORGS } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { book, reopenBook } from '$lib/book.svelte.js';
	import { destroy, updateAsset } from '$lib/pb.js';
	import { countLine, countedLine } from '$lib/counts.js';
	import { adds, addsLine, riseOf } from '$lib/rises.js';
	import { confirmRise, declineRise, doerIdOf } from '$lib/rising.js';
	import { load as loadWork, orgOf } from '$lib/work.svelte.js';
	import {
		ASSETS,
		LIABILITIES,
		attention,
		cashAbout,
		cashThrough,
		direction,
		isMoneyCategory,
		valuesOf,
		categoryName,
		events,
		money,
		owedAgainst,
		transactions,
		ownBook,
		ownerLine,
		ownersOf,
		FOCUS_QUESTION,
		stateOf,
		statuses,
		valuedLine
	} from '$lib/assets.js';

	const id = $derived($page.params.id ?? '');
	/* Read again when the book is: a rise added here changes it without
	   leaving the page. */
	const a = $derived.by(() => (void book.reads, ASSETS[id]));
	const why = $derived.by(() => (void book.reads, attention(id)));
	const marks = $derived(statuses(a));
	const owners = $derived.by(() => (void book.reads, ownersOf({ cls: 'asset', id })));
	const owed = $derived.by(() => (void book.reads, owedAgainst(id)));
	const history = $derived.by(() => (void book.reads, events(id)));

	/* A money account's value is its balance. Under it: the lines that
	   go through it. Any other asset shows the lines that are for it —
	   its own and those on what is owed against it. */
	const isMoney = $derived(isMoneyCategory(a.category));
	const readings = $derived.by(() => (void book.reads, valuesOf(id)));
	const moved = $derived(
		readings.length > 1
			? readings[readings.length - 1].amount - readings[readings.length - 2].amount
			: null
	);
	const lines = $derived(
		(isMoney
			? cashThrough(id)
			: [
					...cashAbout(id),
					...owed.flatMap((l) => transactions().filter((t) => t.liability === l.id && !t.asset))
				]
		).filter((t) => !t.of)
	);
	/** @param {import('$lib/assets.js').Tx} t */
	const amountOf = (t) => `${direction(t.type) === 'in' ? '+' : '−'}${money(t.amount)}`;
	/** @param {import('$lib/assets.js').Tx} t */
	const lineMeta = (t) =>
		[
			t.frequency,
			isMoney
				? t.liability
					? LIABILITIES[t.liability]?.name
					: t.asset
						? ASSETS[t.asset]?.name
						: direction(t.type) === 'in'
							? 'income'
							: 'a bill'
				: t.account
					? `through ${ASSETS[t.account]?.name ?? 'an account'}`
					: ''
		]
			.filter(Boolean)
			.join(' · ');

	const ownerHref = $derived(
		owners.length === 1
			? `/records/ownership/${owners[0].id}`
			: owners.length
				? `/records/ownership?owned=${id}`
				: `/records/ownership/add?owned=${id}`
	);

	let busy = $state(false);
	let fault = $state('');

	const STANDING = ['Now', 'Soon', 'Later'];
	// svelte-ignore state_referenced_locally
	let standing = $state(Math.max(0, STANDING.indexOf(stateOf(a))));
	/** @param {number} i */
	async function stand(i) {
		fault = '';
		try {
			await updateAsset(id, { state: STANDING[i] });
			await reopenBook();
		} catch (/** @type {any} */ err) {
			standing = Math.max(0, STANDING.indexOf(stateOf(a)));
			fault = err?.message || 'The server did not answer.';
		}
	}

	/* The tasks that name this asset: open ones in reading order, then done. */
	const tasks = $derived(
		inOrder(work.tasks.filter((t) => t.asset === id)).sort(
			(x, y) => Number(x.state === 'Done') - Number(y.state === 'Done')
		)
	);

	/* Rises waiting for the OK, and the switch to add them when done. */
	const waiting = $derived(
		work.tasks.filter((t) => t.asset === id && t.state === 'Done' && t.rise === 'Waiting')
	);
	const rises = $derived(tasks.some((t) => adds(t, a)) || !!a.riseWhenDone);
	const RISING = ['Wait for my OK', 'Rise when done'];
	// svelte-ignore state_referenced_locally
	let rising = $state(a.riseWhenDone ? 1 : 0);
	/** @param {number} i */
	async function riseWhen(i) {
		fault = '';
		try {
			await updateAsset(id, { rise_when_done: i === 1 });
			await reopenBook();
		} catch (/** @type {any} */ err) {
			rising = a.riseWhenDone ? 1 : 0;
			fault = err?.message || 'The server did not answer.';
		}
	}
	/** @param {import('$lib/work.js').Task} t */
	const byWhom = (t) => {
		const o = orgOf(doerIdOf(t));
		return !o || o.self ? 'done by you' : `done by ${o.name}`;
	};
	/** @param {import('$lib/work.js').Task} t */
	const cannot = (t) => {
		const r = riseOf(t, a);
		return 'problem' in r ? r.problem : '';
	};
	let deciding = $state('');
	/** @param {import('$lib/work.js').Task} t @param {boolean} yes */
	async function decide(t, yes) {
		deciding = t.id;
		fault = '';
		try {
			await (yes ? confirmRise(t) : declineRise(t));
			await loadWork();
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
		}
		deciding = '';
	}

	/* Letting go is a date on the record, so undoing a mistaken one is
	   clearing it. The line in the timeline stays: it did get recorded. */
	async function bringBack() {
		busy = true;
		fault = '';
		try {
			await updateAsset(id, { let_go: null, state: 'Now' });
			await reopenBook();
			await goto(`/records/assets/${id}/timeline`);
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}

	const facts = $derived([
		{ label: 'Rights', value: a.rights || '—' },
		{ label: 'Period', value: a.period || '—' },
		{ label: 'Tangibility', value: a.tangibility },
		{ label: 'Liquidity', value: a.liquidity },
		{ label: 'Inventory', value: a.inventory },
		a.countUnit
			? { label: 'Count', value: countedLine(a) }
			: { label: 'Quantity', value: String(a.quantity) }
	]);
</script>

<svelte:head><title>{a.name} · Chief</title></svelte:head>

<Screen back="/records" nav={false}>
	<PageHead eyebrow={categoryName(a.category)} title={a.name} meta={a.blurb} />
	{#if marks.length}<Chips t="warm" items={marks} active={-1} />{/if}
	<SphereTags keys={a.spheres} />

	{#if a.letGo}
		<Banner title="Let go" meta="No longer held. The record and its history stay." />
		{#if ownBook()}
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				primary={false}
				label={busy ? 'Saving…' : 'It is still held — bring it back'}
				onclick={bringBack}
				disabled={busy}
			/>
		{/if}
	{:else}
		<!-- Shown greyed when signed out rather than hidden: a control that
		     is not there cannot be found, and samples cannot be changed. -->
		<Seg
			t="warm"
			label={FOCUS_QUESTION}
			items={STANDING}
			bind:active={standing}
			onpick={stand}
			disabled={!ownBook()}
			note={ownBook() ? '' : 'Sign in to change this. These are samples.'}
		/>
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		{#if why.length}
			<Note>Missing: {why.join(' · ')}</Note>
		{/if}
	{/if}

	<Row
		t="warm"
		href={ownerHref}
		title="Owner"
		meta={ownerLine(id)}
		trailing={owners.length ? '›' : '⚠'}
	/>
	<Row
		t="warm"
		href="/records/assets/{id}/valuation"
		title={isMoney ? 'Balance' : 'Value'}
		meta={isMoney && moved !== null
			? `${valuedLine(a).replace('reviewed', 'read')} · ${moved < 0 ? 'down' : 'up'} ${money(Math.abs(moved))} since the reading before`
			: isMoney
				? valuedLine(a).replace('reviewed', 'read')
				: a.countUnit
					? `${countLine(a.count ?? 0, a.countUnit)} · ${valuedLine(a)}`
					: valuedLine(a)}
		trailing={a.value === null ? '⚠' : '›'}
	/>
	{#if isMoney && ownBook() && !a.letGo}
		<Btn t="warm" href="/records/assets/{id}/valuation?update" label="Update balance" />
	{/if}

	{#if waiting.length}
		<SectionHead label="Rises waiting for your OK" t="warm" count={waiting.length} />
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		{#each waiting as t (t.id)}
			<Row
				t="warm"
				href="/work/tasks/{t.id}"
				title={t.name}
				meta="{addsLine(t, a)} · {byWhom(t)}"
				trailing="›"
			/>
			{#if cannot(t)}
				<Note>{cannot(t)}</Note>
			{:else if ownBook()}
				<div class="pair">
					<Btn
						t="warm"
						label={deciding === t.id ? 'Saving…' : 'Add it'}
						onclick={() => decide(t, true)}
						disabled={!!deciding}
					/>
					<Btn
						primary={false}
						label="Not this time"
						onclick={() => decide(t, false)}
						disabled={!!deciding}
					/>
				</div>
			{/if}
		{/each}
	{/if}

	<SectionHead label="Work on it" t="cool" count={tasks.filter((t) => t.state !== 'Done').length} />
	{#each tasks as t (t.id)}
		<Row
			t="cool"
			href="/work/tasks/{t.id}"
			title={t.name}
			meta={[
				t.state,
				t.effort ? `${t.effort.toLowerCase()} effort` : '',
				adds(t, a)
					? `adds ${addsLine(t, a).slice(1)}`
					: t.gain
						? `should add ${money(t.gain)}`
						: '',
				t.state === 'Done' && t.rise === 'Added' ? 'added' : '',
				t.state === 'Done' && t.rise === 'Declined' ? 'not added' : ''
			]
				.filter(Boolean)
				.join(' · ')}
			trailing="›"
			quiet={t.state === 'Done'}
		/>
	{:else}
		<Blank>No task names it yet.</Blank>
	{/each}
	{#if ownBook() && !a.letGo}
		<Btn t="cool" primary={false} href="/work/tasks/new?asset={id}" label="Add a task for it" />
	{/if}
	{#if rises && !a.letGo}
		<Seg
			t="warm"
			label="When a task that adds to it is done"
			items={RISING}
			bind:active={rising}
			onpick={riseWhen}
			disabled={!ownBook()}
		/>
	{/if}

	<SectionHead
		label={isMoney ? 'Through this account' : 'Money tied to it'}
		t="warm"
		count={lines.length}
	/>
	{#each lines as t (t.id)}
		<Row
			t="warm"
			href="/records/money/entry/{t.id}"
			title={t.label}
			meta={lineMeta(t)}
			trailing={amountOf(t)}
		/>
	{:else}
		<Blank>
			{isMoney ? 'No payments say they go through this account.' : 'No payments are tied to it.'}
		</Blank>
	{/each}
	{#if ownBook() && !a.letGo && !isMoney}
		<Btn primary={false} href="/records/money/amount?for=asset:{id}" label="Add a payment for it" />
	{/if}
	{#if a.tangibility === 'Tangible'}
		<Row
			t="warm"
			href="/records/assets/{id}/movement"
			title="Storage and movement"
			meta={a.storage || 'Not recorded'}
			trailing={a.movement ? '⚠' : '›'}
		/>
	{/if}

	<SectionHead label="Claims & files" t="warm" count={a.claims.length} />
	{#each a.claims as c, i (i)}
		<Row
			t="warm"
			href="/records/assets/{id}/proof"
			title={c.kind}
			meta={c.detail}
			trailing={c.verified ? '✓' : '—'}
		/>
	{:else}
		<Blank>No proof on file. A claim with nothing behind it is only a say-so.</Blank>
	{/each}
	<Btn primary={false} href="/records/assets/{id}/proof/new" label="Add proof" />

	<SectionHead label="Attributes" t="warm" />
	<Facts items={facts} />
	<Btn primary={false} href="/records/assets/{id}/details" label="Edit attributes" />
	{#if ownBook() && !a.letGo && !isMoney}
		<Btn
			primary={false}
			href="/records/assets/{id}/count"
			label={a.countUnit ? 'Change its count or rate' : 'Count it in its own unit'}
		/>
	{/if}

	<SectionHead label="Owed against it" t="warm" count={owed.length} />
	{#each owed as l (l.id)}
		<Row
			t="warm"
			href="/records/money/liabilities/{l.id}"
			title={l.name}
			meta="{money(l.balance)} left · {l.lender ? ORGS[l.lender]?.name : 'lender not linked'}"
			trailing="›"
		/>
	{:else}
		<Blank>Nothing is owed against it.</Blank>
	{/each}

	<SectionHead label="Timeline" t="warm" count={history.length} />
	{#each history.slice(0, 3) as h, i (i)}
		<Row t="warm" title={h.type} meta={h.detail} trailing={h.when} />
	{:else}
		<Blank>Nothing recorded yet.</Blank>
	{/each}
	{#if history.length > 3}
		<Btn primary={false} href="/records/assets/{id}/timeline" label="Whole timeline" />
	{/if}

	{#if ownBook() && !a.letGo}
		<Btn t="warm" href="/records/assets/{id}/record" label="Record what happened" />
	{/if}
	<Btn t="ai" primary={false} href="/" label="Jot an asset update" />
	{#if ownBook() && a.fixed}
		<Note>
			Every book keeps one money account, so this one cannot be deleted or let go. Rename it to your
			bank, or to wherever the money is kept.
		</Note>
	{:else if ownBook()}
		<Delete
			what={a.name}
			warn="Its values, history, proofs and ownership links go with it. If it was sold or given away, record that it was let go instead, and it keeps its history."
			label="Delete this asset"
			ondelete={async () => {
				await destroy('assets', id);
				await reopenBook();
				await goto('/records/assets', { replaceState: true });
			}}
		/>
	{/if}
</Screen>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
</style>
