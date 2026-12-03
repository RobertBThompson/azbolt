<script>
	/**
	 * Share and work: a read-only widget on the Dash, under Value · Owed ·
	 * Equity (stakes and sight, step 6).
	 *
	 * For the sphere being looked through:
	 * - **Share**: what the organizations here hold of organizations one
	 *   step out, by their shares ("Child2's 1 of 6 shares of Household
	 *   Group: $183.33"). The same figure Value · Owed · Equity gives as a
	 *   share held one step out; a share of an organization in view is in
	 *   Value through it, and listed on its own page.
	 * - **Work**: what the tasks they did added, from the rises logged
	 *   with who did them.
	 * - What the open tasks here would add, and how much of it counts here.
	 *
	 * Nothing here is entered. It shows only when there is something to
	 * say, so a book with no shares, rises or adding tasks is not handed
	 * an empty box.
	 */
	import { onMount } from 'svelte';
	import { ASSETS, LINKS, ORGS, RISES, money } from '$lib/assets.js';
	import { book, openBook } from '$lib/book.svelte.js';
	import { isRated, worthOf } from '$lib/counts.js';
	import { assetShare, outsideWorth, seeing, taskThrough } from '$lib/inSight.js';
	import { adds } from '$lib/rises.js';
	import { projection, sharesHeld, workDone } from '$lib/shareWork.js';
	import { inFocus, sphereOf } from '$lib/spheres.svelte.js';
	import { shell } from '$lib/state.svelte.js';
	import { taskSpheresOf } from '$lib/work.js';
	import { work } from '$lib/work.svelte.js';

	let opened = $state(false);
	onMount(() => {
		openBook()
			.catch(() => {})
			.finally(() => (opened = true));
	});

	/** @param {string} id */
	const nameOf = (id) => (ORGS[id]?.self ? 'You' : (ORGS[id]?.name ?? 'An organization'));
	/** "Child2's", "Your". @param {string} id */
	const whose = (id) => (ORGS[id]?.self ? 'Your' : `${nameOf(id)}'s`);
	/** @param {number} units @param {number} total */
	const part = (units, total) =>
		total === 10_000
			? `${Number(((units / total) * 100).toFixed(2))}%`
			: `${units} of ${total} ${total === 1 ? 'share' : 'shares'}`;
	/** @param {number} n @param {string} one */
	const count = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

	const figures = $derived.by(() => {
		if (!opened) return null;
		void book.reads;
		void shell.sphere;
		const sight = seeing();
		const shares = sharesHeld(
			sight,
			LINKS,
			/** @type {Record<string, import('$lib/sight.js').Org>} */ (ORGS),
			outsideWorth
		);
		const done = workDone(sight, RISES);
		const open = inFocus(
			work.tasks.filter((t) => t.state !== 'Done'),
			(t) => taskSpheresOf(t, work.endeavors, work.orgs),
			taskThrough
		)
			.map((x) => x.item)
			.filter((t) => adds(t, ASSETS[t.asset]))
			.map((t) => {
				const a = ASSETS[t.asset];
				return {
					asset: t.asset,
					adds: isRated(a) ? worthOf(t.gainCount ?? 0, a.rate ?? 0) : t.gain,
					share: assetShare(t.asset)
				};
			});
		const ahead = projection(open);
		return {
			shares,
			done,
			ahead,
			share: shares.reduce((n, s) => n + s.worth, 0),
			added: done.reduce((n, w) => n + w.added, 0),
			any: shares.length + done.length + ahead.length > 0
		};
	});

	const where = $derived(shell.sphere === 'all' ? 'All spheres' : sphereOf(shell.sphere).label);
</script>

{#if figures?.any}
	<section class="sw" aria-label="Share and work, {where}">
		<header>
			<span class="eyebrow">Share · Work</span>
			<span class="where">{where}</span>
		</header>
		<div class="figs">
			<div class="fig" aria-label="Share: {money(figures.share)}">
				<span class="a" aria-hidden="true">{money(figures.share)}</span>
				<span class="b" aria-hidden="true">Share</span>
			</div>
			<div class="fig" aria-label="Work: {money(figures.added)} added">
				<span class="a" aria-hidden="true">+{money(figures.added)}</span>
				<span class="b" aria-hidden="true">Work</span>
			</div>
		</div>
		<ul class="lines">
			{#each figures.shares.slice(0, 3) as s, i (i)}
				<li>
					<span>{whose(s.holder)} {part(s.units, s.total)} of {nameOf(s.held)}</span>
					<span class="v">{money(s.worth)}</span>
				</li>
			{/each}
			{#if figures.shares.length > 3}
				<li class="more">and {figures.shares.length - 3} more shares</li>
			{/if}
			{#each figures.done.slice(0, 3) as w (w.org)}
				<li>
					<span>{nameOf(w.org)}: {count(w.tasks, 'task')} done</span>
					<span class="v">+{money(w.added)}</span>
				</li>
			{/each}
		</ul>
		{#each figures.ahead.slice(0, 2) as p (p.asset)}
			<p class="meta">
				{count(p.tasks, 'open task')} would add {money(p.adds)} to {ASSETS[p.asset]?.name ??
					'an asset'}{p.here !== p.adds ? `; ${money(p.here)} of it counts here` : ''}.
			</p>
		{/each}
		<p class="meta quiet">
			Read only. Share is what those here hold of organizations one step out; Work is what their
			finished tasks added.
		</p>
	</section>
{/if}

<style>
	.sw {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 14px 12px;
		border: 1px solid rgba(255, 255, 255, 0.22);
		border-radius: var(--r-md);
		background: var(--gloss), var(--grad-night);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.25),
			0 12px 26px -12px rgba(16, 14, 40, 0.65);
		color: #ffffff;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
	}
	.eyebrow {
		color: rgba(255, 255, 255, 0.92);
	}
	.where {
		font-size: 13.5px;
		font-weight: 600;
		color: rgba(255, 255, 255, 0.85);
	}
	.figs {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.fig {
		min-width: 0;
	}
	.a {
		display: block;
		font-family: var(--font-display);
		font-size: 20px;
		font-weight: 700;
		line-height: 1.15;
		font-variant-numeric: tabular-nums lining-nums;
		overflow-wrap: anywhere;
	}
	.b {
		display: block;
		margin-top: 2px;
		font-size: var(--fs-xs);
		color: rgba(255, 255, 255, 0.9);
	}
	.lines {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.lines li {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-size: 14px;
		line-height: 1.35;
		color: rgba(255, 255, 255, 0.92);
	}
	.lines .v {
		flex: none;
		font-weight: 700;
		font-variant-numeric: tabular-nums lining-nums;
	}
	.lines .more {
		color: rgba(255, 255, 255, 0.8);
	}
	.meta {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.35;
		color: rgba(255, 255, 255, 0.9);
	}
	.meta.quiet {
		color: rgba(255, 255, 255, 0.78);
	}
</style>
