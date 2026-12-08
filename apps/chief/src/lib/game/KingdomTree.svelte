<script>
	/**
	 * Your Kingdom as a tree (Game Bible §13: "orgs forming and linking into
	 * a tree"): you at the root, each organization you form a branch that
	 * grows from you (or from the organization that owns it), and its assets
	 * the leaves on it. Assets still held by you alone sit at the root,
	 * dimmer: not yet aligned. A stalled organization's ring turns rust; a
	 * named Manager is a gold star.
	 *
	 * The picture carries no information the list under it does not.
	 */

	/**
	 * @type {{
	 *   orgs: import('./engine.js').Org[], assets: import('./engine.js').Asset[],
	 *   stalled?: string[], money: (n: number) => string
	 * }}
	 */
	let { orgs, assets, stalled = [], money } = $props();
	const uid = $props.id();

	// Measured, so on a phone the tree is drawn narrower and its names stay big enough to read.
	let width = $state(0);
	const narrow = $derived(width > 0 && width < 520);
	const W = $derived(narrow ? 400 : 640);
	const H = 300;
	const ROOT = $derived({ x: W / 2, y: H - 40 });
	const own = $derived(orgs.filter((o) => o.id !== 'me'));
	const top = $derived(own.filter((o) => !o.parent || o.parent === 'me' || !own.some((p) => p.id === o.parent)));
	/** Where each organization sits: the first tier across the middle, owned ones above their owner. */
	const pos = $derived.by(() => {
		/** @type {Record<string, { x: number, y: number }>} */
		const at = {};
		top.forEach((o, i) => {
			at[o.id] = { x: top.length === 1 ? W / 2 : 70 + (i / (top.length - 1)) * (W - 140), y: 150 };
		});
		const kids = own.filter((o) => !top.includes(o));
		kids.forEach((o) => {
			const p = at[o.parent ?? ''] ?? ROOT;
			const siblings = kids.filter((k) => k.parent === o.parent);
			const j = siblings.indexOf(o);
			// A lone child sits off to the side, toward the middle, so its branch curves and does not run through its name.
			const dx = siblings.length === 1 ? (p.x <= W / 2 ? 95 : -95) : (j - (siblings.length - 1) / 2) * 120;
			at[o.id] = { x: Math.min(W - 70, Math.max(70, p.x + dx)), y: 56 };
		});
		return at;
	});
	/** A branch, curving up from one point to another. @param {{ x: number, y: number }} a @param {{ x: number, y: number }} b */
	const branch = (a, b) => `M${a.x},${a.y} C${a.x},${(a.y + b.y) / 2 + 30} ${b.x},${(a.y + b.y) / 2 + 20} ${b.x},${b.y + 26}`;
	// With no organization owned by another, the top band is left off.
	const tiers = $derived(own.some((o) => !top.includes(o)) ? 2 : 1);
	const loose = $derived(assets.filter((a) => a.org === 'me' || !own.some((o) => o.id === a.org)));
	/** @param {string} s */
	const short = (s) => {
		const n = narrow ? 13 : 16;
		return s.length > n ? `${s.slice(0, n - 1)}…` : s;
	};
	const words = $derived(
		own.length
			? `You, with ${own.length} organization${own.length === 1 ? '' : 's'}: ${own.map((o) => `${o.name} holding ${assets.filter((a) => a.org === o.id).length} asset${assets.filter((a) => a.org === o.id).length === 1 ? '' : 's'}`).join('; ')}.${loose.length ? ` ${loose.length} held by you alone.` : ''}`
			: 'Just you so far. Form an organization to grow the tree.'
	);
</script>

<div class="wrap" bind:clientWidth={width}>
<svg class="tree" viewBox="0 {tiers === 2 ? 0 : 92} {W} {tiers === 2 ? H : H - 92}" role="img" aria-label={words}>
	<defs>
		<radialGradient id="root-{uid}">
			<stop offset="0%" stop-color="#fff3c4" />
			<stop offset="60%" stop-color="#f2b632" />
			<stop offset="100%" stop-color="#f2b632" stop-opacity="0" />
		</radialGradient>
		<filter id="glow-{uid}" filterUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
			<feGaussianBlur stdDeviation="3.5" result="b" />
			<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
		</filter>
	</defs>

	{#each own as o (o.id)}
		{@const p = pos[o.id]}
		{@const from = top.includes(o) ? ROOT : (pos[o.parent ?? ''] ?? ROOT)}
		{#if p}
			<path class="branch" d={branch(from, p)} filter="url(#glow-{uid})" />
		{/if}
	{/each}

	<circle cx={ROOT.x} cy={ROOT.y} r="34" fill="url(#root-{uid})" class="root-glow" />
	<circle cx={ROOT.x} cy={ROOT.y} r="20" class="root" />
	<text x={ROOT.x} y={ROOT.y + 5} class="root-t">Me</text>
	{#each loose.slice(0, 6) as a, i (a.id)}
		<g class="leaf loose" transform="translate({ROOT.x + (i - (Math.min(6, loose.length) - 1) / 2) * 22},{ROOT.y + 30})">
			<rect x="-6" y="-6" width="12" height="12" rx="2" transform="rotate(45)" />
		</g>
	{/each}

	{#each own as o (o.id)}
		{@const p = pos[o.id]}
		{@const held = assets.filter((a) => a.org === o.id)}
		{#if p}
			<g class="org" class:stalled={stalled.includes(o.id)} transform="translate({p.x},{p.y})">
				<circle r="26" class="ring" />
				<text y="6" class="role">{(o.role || '?').charAt(0)}</text>
				{#if o.manager}<text x="20" y="-16" class="star">★</text>{/if}
				{#each held.slice(0, 5) as a, i (a.id)}
					{@const ang = (-150 + i * 30) * (Math.PI / 180)}
					<g class="leaf" class:leased={a.leased} transform="translate({Math.cos(ang) * 38},{Math.sin(ang) * 38})">
						<rect x="-6" y="-6" width="12" height="12" rx="2" transform="rotate(45)" />
					</g>
				{/each}
				{#if held.length > 5}<text x="40" y="-30" class="more">+{held.length - 5}</text>{/if}
				<text y="44" class="name">{short(o.name)}</text>
				{#if held.length}<text y="58" class="worth">{money(held.reduce((n, a) => n + a.worth, 0))}</text>{/if}
			</g>
		{/if}
	{/each}
</svg>
</div>

<style>
	.wrap {
		width: 100%;
	}
	.tree {
		display: block;
		width: 100%;
		height: auto;
	}
	.branch {
		fill: none;
		stroke: #f2c14e;
		stroke-width: 4;
		stroke-linecap: round;
		stroke-dasharray: 600;
		stroke-dashoffset: 600;
		animation: grow 1.2s cubic-bezier(0.3, 0.7, 0.2, 1) forwards;
	}
	@keyframes grow {
		to {
			stroke-dashoffset: 0;
		}
	}
	.root {
		fill: #2a1d62;
		stroke: #ffe39a;
		stroke-width: 3;
	}
	.root-glow {
		animation: breathe 3s ease-in-out infinite;
		transform-origin: center;
		transform-box: fill-box;
	}
	@keyframes breathe {
		50% {
			opacity: 0.6;
			transform: scale(1.12);
		}
	}
	.root-t {
		font-size: 13px;
		font-weight: 800;
		text-anchor: middle;
		fill: #ffe39a;
	}
	.org {
		animation: appear 0.5s 0.8s both;
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	.ring {
		fill: rgba(42, 29, 98, 0.92);
		stroke: #ffe39a;
		stroke-width: 3;
	}
	.stalled .ring {
		stroke: #ff8a70;
		stroke-dasharray: 6 4;
	}
	.role {
		font-size: 18px;
		font-weight: 800;
		text-anchor: middle;
		fill: #ffffff;
	}
	.star {
		font-size: 15px;
		fill: #f2b632;
		text-anchor: middle;
	}
	.name {
		font-size: 13px;
		font-weight: 800;
		text-anchor: middle;
		fill: #ffffff;
		paint-order: stroke;
		stroke: rgba(20, 12, 50, 0.85);
		stroke-width: 4px;
	}
	.worth {
		font-size: 11.5px;
		font-weight: 700;
		text-anchor: middle;
		fill: #ffd36b;
		paint-order: stroke;
		stroke: rgba(20, 12, 50, 0.85);
		stroke-width: 3px;
	}
	.leaf rect {
		fill: #7ad27a;
		stroke: #d9ffd9;
		stroke-width: 1.5;
	}
	.leaf.leased rect {
		fill: #5fd3b8;
	}
	.leaf.loose rect {
		fill: rgba(255, 255, 255, 0.35);
		stroke: rgba(255, 255, 255, 0.6);
	}
	.more {
		font-size: 11px;
		font-weight: 800;
		fill: #d9ffd9;
	}
	@media (prefers-reduced-motion: reduce) {
		.branch {
			animation: none;
			stroke-dashoffset: 0;
		}
		.root-glow,
		.org {
			animation: none;
		}
	}
</style>
