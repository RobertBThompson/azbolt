<script>
	/**
	 * An organization's Ownership or Control section (wave 13). The two
	 * are separate things and separate sections:
	 *
	 *   Ownership  Owned by / Owns, each with its share ("1 of 6").
	 *              Credit and value follow it.
	 *   Control    Controlled by / Controls: who decides and manages. No
	 *              share. It carries up a chain: A controls B and B
	 *              controls C, so A has a say over C, shown "through B".
	 *
	 * Name first: pick the other side and save; the share (or a note on
	 * what control covers) is under Build it out. A link that would close
	 * a loop is refused in plain words.
	 */
	import { Alert, Btn, Expander, Field, Note, Row, SectionHead, Seg, Select } from '$lib/kit';
	import { activeAssets, currentBook, nodeName } from '$lib/assets.js';
	import { controlOf, controlProblem, ownershipOf, ownershipProblem, ownershipRoom, shareLabel } from '$lib/holdings.js';
	import { addControl, addOwnership } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';
	import { withNext } from '$lib/nav.js';

	/** @type {{ id: string, live: boolean, kind: 'own'|'control' }} */
	let { id, live, kind } = $props();

	const own = $derived(kind === 'own');
	const book = $derived(currentBook());
	/** @typedef {{ key: string, link: import('$lib/assets.js').Link, node: import('$lib/assets.js').Node, meta: string }} Line */
	/** @param {import('$lib/assets.js').Link} l @param {import('$lib/assets.js').Node} node */
	const ownLine = (l, node) => ({ key: l.id, link: l, node, meta: shareLabel(l) });
	/** @param {import('$lib/holdings.js').Reach} r */
	const reachLine = (r) => ({
		key: `${r.link.id}:${r.node.cls}:${r.node.id}`,
		link: r.link,
		node: r.node,
		meta: r.direct ? r.note || 'Decides and manages' : `through ${r.via.join(', ')}`
	});
	/** @type {{ above: Line[], below: Line[] }} */
	const lists = $derived.by(() => {
		if (own) {
			const o = ownershipOf(id, book);
			return { above: o.ownedBy.map((l) => ownLine(l, l.owner)), below: o.owns.map((l) => ownLine(l, l.owned)) };
		}
		const c = controlOf(id, book);
		return { above: c.controlledBy.map(reachLine), below: c.controls.map(reachLine) };
	});
	const words = $derived(
		own
			? {
					title: 'Ownership',
					lede: 'Who owns a share of it, and what it owns. Credit and value follow ownership.',
					above: 'Owned by',
					below: 'Owns',
					noAbove: 'No one owns a share of this yet.',
					noBelow: 'Owns nothing yet.',
					add: '+ Add ownership',
					save: 'Add ownership',
					pickAbove: 'Who owns a share',
					pickBelow: 'What it owns',
					t: 'warm'
				}
			: {
					title: 'Control',
					lede: 'Who decides and manages it, and what it decides and manages. Control holds no share, and carries up a chain.',
					above: 'Controlled by',
					below: 'Controls',
					noAbove: 'No one decides or manages this yet.',
					noBelow: 'Decides and manages nothing yet.',
					add: '+ Add control',
					save: 'Add control',
					pickAbove: 'Who decides and manages it',
					pickBelow: 'What it decides and manages',
					t: 'cool'
				}
	);

	let adding = $state(false);
	// 0: the other side holds this one; 1: this one holds the other side.
	let side = $state(0);
	let other = $state('');
	let parts = $state('');
	let of = $state('');
	let note = $state('');
	let busy = $state(false);
	let problem = $state('');

	const orgOptions = $derived(
		Object.entries(book.orgs)
			.filter(([k]) => k !== id)
			.map(([k, o]) => ({ value: `organization:${k}`, label: o.name }))
			.sort((a, b) => a.label.localeCompare(b.label))
	);
	const assetOptions = $derived(activeAssets(book).map((a) => ({ value: `asset:${a.id}`, label: `${a.name} (asset)` })));
	const options = $derived(side === 0 ? orgOptions : [...orgOptions, ...assetOptions]);

	const pair = $derived.by(() => {
		const [cls, oid] = other.split(':');
		/** @type {import('$lib/assets.js').Node} */
		const held =
			side === 0 ? { cls: 'organization', id } : { cls: cls === 'asset' ? 'asset' : 'organization', id: oid ?? '' };
		return { from: side === 0 ? (oid ?? '') : id, held };
	});
	const room = $derived(own && pair.held.id ? ownershipRoom(pair.held, book) : null);
	// An owned side already divided into units (or in percent) fixes "out of".
	const fixedOf = $derived(room?.total ?? (room?.recorded ? 100 : null));

	/** @param {string} v */
	const num = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(/,/g, '')));

	function reset() {
		other = '';
		parts = '';
		of = '';
		note = '';
		problem = '';
	}

	async function save() {
		problem = '';
		let ok = false;
		if (own) {
			const p = num(parts);
			const o = fixedOf ?? num(of) ?? (p === null ? null : 100);
			if (p !== null && !Number.isFinite(p)) return void (problem = 'Units must be a number, like 1.');
			if (o !== null && !(Number.isFinite(o) && o > 0)) return void (problem = 'Out of must be a number more than 0, like 6.');
			const f = { ...pair, parts: p, of: o };
			const msg = ownershipProblem(f, book);
			if (msg) return void (problem = msg);
			busy = true;
			ok = await addOwnership(f);
		} else {
			const f = { ...pair, note };
			const msg = controlProblem(f, book);
			if (msg) return void (problem = msg);
			busy = true;
			ok = await addControl(f);
		}
		busy = false;
		if (ok) {
			reset();
			adding = false;
		} else problem = status.error || 'Could not save.';
	}

	/** @param {import('$lib/assets.js').Link} l */
	const href = (l) => withNext(`/records/ownership/${l.id}`, `/organizations/${id}`);
</script>

<SectionHead label={words.title} t={words.t} size="large" count={lists.above.length + lists.below.length} />
<p class="lede">{words.lede}</p>

<h3 class="sub">{words.above}</h3>
{#each lists.above as l (l.key)}
	<Row t={words.t} href={href(l.link)} title={nodeName(l.node, book)} meta={l.meta} trailing="›" />
{:else}
	<Note>{words.noAbove}</Note>
{/each}

<h3 class="sub">{words.below}</h3>
{#each lists.below as l (l.key)}
	<Row t={words.t} href={href(l.link)} title={nodeName(l.node, book)} meta={l.meta} trailing="›" />
{:else}
	<Note>{words.noBelow}</Note>
{/each}

{#if live}
	{#if adding}
		<form
			class="add"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<Seg
				a="{words.above}…"
				b="{words.below}…"
				t={words.t}
				bind:active={side}
				onpick={() => {
					other = '';
					problem = '';
				}}
			/>
			<Select label={side === 0 ? words.pickAbove : words.pickBelow} placeholder="Pick one" {options} bind:value={other} />
			{#if own}
				<Expander label="Build it out" t={words.t} lede="The share can wait. Left alone, it is recorded as not known yet.">
					<div class="pair">
						<Field label="Units" placeholder="1" hint="How many it owns." bind:value={parts} />
						{#if fixedOf}
							<div class="fixed">
								<span class="eyebrow">Out of</span>
								<span class="val">{fixedOf.toLocaleString('en-US')}</span>
								<span class="hint">{room?.total ? 'What it is divided into.' : 'In percent, like its other shares.'}</span>
							</div>
						{:else}
							<Field label="Out of" placeholder="100" hint="6 divides it into 6 units; 100 is percent." bind:value={of} />
						{/if}
					</div>
					{#if room && (room.total || room.recorded)}
						<p class="note">{room.left.toLocaleString('en-US')} of {(room.total ?? 100).toLocaleString('en-US')} is left to own.</p>
					{/if}
				</Expander>
			{:else}
				<Expander label="Build it out" t={words.t} lede="A note on what it decides and manages can wait.">
					<Field label="What it decides and manages" placeholder="For example: meetings and house rules" hint="Optional." bind:value={note} />
				</Expander>
			{/if}
			{#if problem}<Alert title="Can't add this" meta={problem} />{/if}
			<Btn t={words.t} type="submit" label={busy ? 'Saving…' : words.save} disabled={busy || !other} />
			<Btn
				primary={false}
				label="Cancel"
				onclick={() => {
					reset();
					adding = false;
				}}
			/>
		</form>
	{:else}
		<Btn primary={false} label={words.add} onclick={() => (adding = true)} />
	{/if}
{/if}

<style>
	.note {
		margin: 0 0 10px;
		font-size: 14px;
		opacity: 0.85;
	}
	/* Both sit directly on the field, so they take its own type colour.
	   They were left on the page ink: dark on indigo, about 1.5 to 1. */
	.lede {
		margin: 0 0 10px;
		font-size: 14px;
		color: var(--on-field-2);
	}
	.sub {
		margin: 14px 0 6px;
		font-size: 13px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--on-field-2);
	}
	.add {
		display: grid;
		gap: 10px;
		margin-top: 8px;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.fixed {
		display: grid;
		gap: 4px;
		align-content: start;
	}
	.fixed .val {
		font-size: 22px;
		padding: 10px 0;
	}
	.fixed .hint {
		font-size: 13px;
		opacity: 0.75;
	}
</style>
