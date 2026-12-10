<script>
	/**
	 * Operation history (Homepage spec §8.4): every bulk edit and bulk
	 * import that wrote anything, newest first, with what it did.
	 *
	 * A bulk edit can be undone: each record goes back to what it was, but
	 * only if nobody has changed it since — a record changed since is left
	 * as it is and named. A bulk import lists the records it made; they are
	 * removed one by one from their own screens, where Chief checks first
	 * that nothing depends on them.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn } from '$lib/kit';
	import { kindOf, shown } from '$lib/bulk/fields.js';
	import { kindWithChoices, listOps, reloadAll, undoEdit } from '$lib/bulk/io.js';
	import { status } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { onMount } from 'svelte';

	const live = $derived(status.source === 'live');
	let ops = $state(/** @type {import('$lib/bulk/io.js').Op[]} */ ([]));
	let loading = $state(true);
	let open = $state('');
	let asking = $state('');
	let busy = $state('');

	async function load() {
		loading = true;
		ops = await listOps();
		loading = false;
	}
	onMount(() => {
		if (live) load();
		else loading = false;
	});

	const HREF = /** @type {Record<string, string>} */ ({
		assets: '/records/assets/',
		tasks: '/work/tasks/',
		people: '/people/',
		organizations: '/organizations/'
	});
	/** @param {string} at */
	const when = (at) => {
		const d = new Date(String(at).replace(' ', 'T'));
		return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	};

	/** @param {import('$lib/bulk/io.js').Op} op */
	async function undo(op) {
		asking = '';
		busy = op.id;
		const kind = kindWithChoices(kindOf(op.collection));
		const r = await undoEdit(op, kind);
		busy = '';
		say(
			r.left.length
				? `Put back ${r.back}. Left ${r.left.length} that changed since: ${r.left.join(', ')}.`
				: `Put back ${r.back} ${r.back === 1 ? 'record' : 'records'}.`,
			{ ms: 6000 }
		);
		await load();
		if (r.back) await reloadAll();
	}
</script>

<svelte:head><title>Operation history · Chief</title></svelte:head>

<Screen back="/settings" backLabel="Back to Settings" nav={false}>
	<h1 class="title">Operation history <span>Bulk edits and imports</span></h1>
	{#if !live}
		<Blank>Sign in to see your bulk changes.</Blank>
		<Btn t="cool" href="/signin?next=/settings/data/history" label="Sign in" />
	{:else}
		<section class="pane" aria-label="Operations">
			{#if loading}
				<p class="pad fine">Loading…</p>
			{:else if !ops.length}
				<p class="pad fine">No bulk changes yet. <a href="/settings/data/edit">Bulk edits</a> · <a href="/settings/data/import">Bulk import</a></p>
			{:else}
				<ul class="ops">
					{#each ops as op (op.id)}
						{@const kind = kindOf(op.collection)}
						<li>
							<div class="row">
								<button type="button" class="head" aria-expanded={open === op.id} onclick={() => (open = open === op.id ? '' : op.id)}>
									<span class="k k-{op.kind}">{op.kind === 'edit' ? 'Edit' : 'Import'}</span>
									<span class="s">{op.summary}</span>
									<span class="w">{when(op.at)}{op.local ? ' · on this device' : ''}{op.undone ? ' · undone' : ''}</span>
								</button>
								{#if op.kind === 'edit' && !op.undone}
									{#if asking === op.id}
										<span class="ask">
											Put these records back?
											<button type="button" class="go" disabled={busy === op.id} onclick={() => undo(op)}>{busy === op.id ? 'Working…' : 'Yes, undo'}</button>
											<button type="button" class="link" onclick={() => (asking = '')}>No</button>
										</span>
									{:else}
										<button type="button" class="undo" onclick={() => (asking = op.id)}>Undo</button>
									{/if}
								{/if}
							</div>
							{#if open === op.id}
								<ul class="detail">
									{#if op.kind === 'edit'}
										{#each op.detail?.rows ?? [] as r (r.id)}
											<li>
												<a href="{HREF[op.collection] ?? '/'}{r.id}">{r.name}</a>
												{#each Object.keys(r.after) as k (k)}
													{@const f = kind.fields.find((x) => x.key === k)}
													<span>{f?.label ?? k}: {f ? `${shown(f, r.before[k])} → ${shown(f, r.after[k])}` : `${r.before[k]} → ${r.after[k]}`}</span>
												{/each}
											</li>
										{/each}
										{#each op.detail?.stale ?? [] as s (s.id)}<li class="warnt">{s.name}: not saved, it had changed since it was loaded</li>{/each}
										{#each op.detail?.failed ?? [] as f (f.id)}<li class="bad">{f.name}: {f.message}</li>{/each}
									{:else}
										{#each op.detail?.made ?? [] as m (m.id)}
											<li>{#if HREF[op.collection]}<a href="{HREF[op.collection]}{m.id}">{m.name || m.id}</a>{:else}{m.name || m.id}{/if}</li>
										{/each}
										{#each op.detail?.failed ?? [] as f, i (i)}<li class="bad">{f}</li>{/each}
									{/if}
								</ul>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</Screen>

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
		margin: 0 2px;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.title span {
		font-family: inherit;
		font-size: 14px;
		font-weight: 600;
		color: var(--on-field-2);
	}
	.pane {
		border-radius: 18px;
		background: #fcfbff;
		color: var(--ink);
		box-shadow: 0 20px 44px -26px rgba(8, 4, 36, 0.95);
		overflow: hidden;
	}
	.pad {
		padding: 12px 14px;
	}
	.fine {
		margin: 0;
		font-size: 13.5px;
		color: var(--ink-3);
	}
	.fine a,
	.detail a {
		font-weight: 700;
		color: var(--tone-cool);
	}
	.ops {
		list-style: none;
		margin: 0;
		padding: 0 14px;
	}
	.ops > li {
		padding: 8px 0;
	}
	.ops > li + li {
		border-top: 1px solid #ece8f5;
	}
	.row {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	.head {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 8px;
		padding: 2px 0;
		border: 0;
		background: none;
		font: inherit;
		text-align: left;
		color: inherit;
		cursor: pointer;
	}
	.k {
		padding: 1px 7px;
		border-radius: 6px;
		font-size: 11.5px;
		font-weight: 800;
	}
	.k-edit {
		background: #fff1d9;
		color: #8a4b0f;
	}
	.k-import {
		background: #e6f0fb;
		color: #1f4f80;
	}
	.s {
		font-size: 14.5px;
		font-weight: 700;
	}
	.w {
		width: 100%;
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.undo,
	.ask button:not(.link) {
		flex: none;
		min-height: 32px;
		padding: 0 10px;
		border: 1px solid #dcd5f0;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.ask {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		font-weight: 700;
	}
	.ask .go {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.detail {
		list-style: none;
		margin: 6px 0 2px;
		padding: 8px 10px;
		border-radius: 10px;
		background: #f5f3fb;
		font-size: 13px;
	}
	.detail li {
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 4px 0;
	}
	.detail span {
		color: var(--ink-2);
	}
	.bad {
		color: var(--tone-alert);
	}
	.warnt {
		color: var(--tone-clay);
	}
	button:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
