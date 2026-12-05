<script>
	import { page } from '$app/stores';
	import Icon from '$lib/kit/Icon.svelte';
	import { status } from '$lib/state.svelte.js';

	/* The columns and offsets place the tabs along the mobile curve. */
	/* Action and People lean outward (`shift`) to give the circles under
	   the mark room (Robert, 5 Dec 2026). */
	const tabs = [
		{ label: 'Sphere', href: '/sphere?hub=1', icon: 'globe', column: 1, y: 30, shift: 0 },
		{ label: 'Action', href: '/work', icon: 'action', column: 2, y: 17, shift: -10 },
		{ label: 'People', href: '/people', icon: 'people', column: 4, y: 17, shift: 10 },
		{ label: 'Asset', href: '/records', icon: 'asset', column: 5, y: 30, shift: 0 }
	];
	// Three circles in an arc under the mark: Notes, the Game (red, not
	// built yet) lowest in the middle, Calendar. Documents left the bar;
	// it is reached from an asset's Claims & files.
	const shortcuts = [
		{ label: 'Notes', href: '/notes', icon: 'notes', tone: '' },
		{ label: 'Game', href: '/game', icon: 'game', tone: 'red' },
		{ label: 'Calendar', href: '/work/calendar', icon: 'calendar', tone: '' }
	];

	/** @param {string} href */
	function active(href) {
		const path = $page.url.pathname;
		if (href === '/') return path === '/';
		if (href.startsWith('/sphere')) href = '/sphere';
		// Notes has its own circle under the mark, which shows as current
		// (design audit L11), so it no longer lights the Sphere tab.
		if (href === '/sphere') return path.startsWith('/sphere') || path === '/documents';
		return path === href || path.startsWith(href + '/');
	}
</script>

<nav aria-label="Primary">
	<!-- Light rising behind the bar: one cool ribbon from the left, one
	     warm from the right, crossing under the mark. Filled and soft,
	     never stroked — there is no line anywhere on this bar. -->
	<svg class="aurora" viewBox="0 0 390 106" preserveAspectRatio="none" aria-hidden="true">
		<defs>
			<linearGradient id="aurora-cool" x1="0" y1="0" x2="1" y2="0.4">
				<stop offset="0" stop-color="#bcd2ee" stop-opacity="0.55" />
				<stop offset="0.6" stop-color="#e9d6e0" stop-opacity="0.22" />
				<stop offset="1" stop-color="#ffffff" stop-opacity="0" />
			</linearGradient>
			<linearGradient id="aurora-warm" x1="1" y1="0" x2="0" y2="0.4">
				<stop offset="0" stop-color="#ffd9a0" stop-opacity="0.6" />
				<stop offset="0.55" stop-color="#f0b8c4" stop-opacity="0.26" />
				<stop offset="1" stop-color="#ffffff" stop-opacity="0" />
			</linearGradient>
			<linearGradient id="aurora-veil" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#ffffff" stop-opacity="0.2" />
				<stop offset="1" stop-color="#ffffff" stop-opacity="0.05" />
			</linearGradient>
		</defs>
		<path fill="url(#aurora-veil)" d="M0 74 C 60 46, 120 96, 195 78 S 330 38, 390 60 V130 H0 Z" />
		<path fill="url(#aurora-cool)" d="M0 42 C 44 26, 84 62, 132 82 S 204 80, 250 70 V130 H0 Z" />
		<path
			fill="url(#aurora-warm)"
			d="M390 30 C 352 24, 318 70, 268 84 S 196 82, 150 72 V130 H390 Z"
		/>
	</svg>

	<!-- The blur is cut to the wave. Left as a rectangle it drew its own
	     top edge straight across the shoulders, where the curve is lower
	     than the box: the line on each side of the bar. -->
	<svg class="defs" width="0" height="0" aria-hidden="true">
		<clipPath id="navclip" clipPathUnits="objectBoundingBox">
			<path
				d="M0 0.3333 C 0.1897 0.3333, 0.2872 0.0417, 0.5 0.0417 C 0.7128 0.0417, 0.8103 0.3333, 1 0.3333 V1 H0 Z"
			/>
		</clipPath>
	</svg>
	<div class="frost"></div>

	<svg class="curve" viewBox="0 0 390 96" preserveAspectRatio="none" aria-hidden="true">
		<defs>
			<!-- The wave is a fill, not an outline. -->
			<linearGradient id="navwave" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#ffffff" stop-opacity="0.8" />
				<stop offset="0.5" stop-color="#ffffff" stop-opacity="0.93" />
				<stop offset="1" stop-color="#f8f5fa" stop-opacity="0.98" />
			</linearGradient>
			<!-- Brightest on the crest, where the mark sits. -->
			<radialGradient id="navsheen" cx="0.5" cy="0.04" r="0.5" fx="0.5" fy="0.04">
				<stop offset="0" stop-color="#ffffff" stop-opacity="0.95" />
				<stop offset="1" stop-color="#ffffff" stop-opacity="0" />
			</radialGradient>
		</defs>
		<path d="M0 32 C 74 32, 112 4, 195 4 C 278 4, 316 32, 390 32 V96 H0 Z" fill="url(#navwave)" />
		<path d="M0 32 C 74 32, 112 4, 195 4 C 278 4, 316 32, 390 32 V96 H0 Z" fill="url(#navsheen)" />
	</svg>

	<div class="row">
		<a href="/" class="jot" aria-label="Home" aria-current={active('/') ? 'page' : undefined}>
			<img src="/logo.png" alt="" width="42" height="42" />
			<span class="jot-label">Home</span>
		</a>

		{#each tabs as tab (tab.href)}
			{@const on = active(tab.href)}
			<a
				class="tab"
				href={tab.href}
				style="--column:{tab.column}; --y:{tab.y}px; --shift:{tab.shift}px"
				aria-current={on ? 'page' : undefined}
			>
				<span class="glyph" class:on><Icon name={tab.icon} size={21} /></span>
				<span class="label" class:on>{tab.label}</span>
				<span class="rail" class:on aria-hidden="true"></span>
			</a>
		{/each}

		<!-- Icons only on a phone (Robert, 5 Dec 2026); the name is read out,
		     and shown beside the icon in the desktop rail. The current one is
		     lit the way a current tab is. -->
		<div class="quick">
			{#each shortcuts as shortcut (shortcut.href)}
				{@const on = $page.url.pathname === shortcut.href}
				<a
					href={shortcut.href}
					class:red={shortcut.tone === 'red'}
					class:on
					aria-current={on ? 'page' : undefined}
					aria-label={shortcut.label}
				>
					<span class="orb"><Icon name={shortcut.icon} size={14} /></span>
					<span class="quick-label">{shortcut.label}</span>
				</a>
			{/each}
		</div>
	</div>
</nav>

<style>
	nav {
		flex: none;
		/* Sticky rather than fixed: it keeps its place in the flow, so
		   nothing has to reserve space for it and the last row of a long
		   page is never hidden underneath. It simply stops scrolling
		   away. */
		position: sticky;
		bottom: 0;
		z-index: 5;
		height: calc(var(--nav) + env(safe-area-inset-bottom));
		padding-bottom: env(safe-area-inset-bottom);
		/* The SVG stops at the bar's own height; this paints the home
		   indicator strip beneath it in the same wash, so the surface does
		   not end in a line part-way down the gesture area. */
		background-color: transparent;
		background-image: linear-gradient(#f8f5fa, #f8f5fa);
		background-size: 100% env(safe-area-inset-bottom);
		background-position: bottom;
		background-repeat: no-repeat;
	}
	.defs {
		position: absolute;
	}
	.aurora {
		position: absolute;
		left: 0;
		bottom: env(safe-area-inset-bottom);
		width: 100%;
		height: 122px;
		pointer-events: none;
		opacity: 0.8;
	}
	.frost {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: var(--nav);
		clip-path: url(#navclip);
		backdrop-filter: blur(16px) saturate(1.4);
		-webkit-backdrop-filter: blur(16px) saturate(1.4);
		pointer-events: none;
	}
	/* The viewBox is the bar's full height, not the wave's, so the fill
	   reaches the bottom edge under every icon. Keeping the element the
	   same height as the viewBox means preserveAspectRatio="none" only
	   ever stretches horizontally, so the wave never distorts.

	   The shadow is cast upward: the bar floats over the page, and this
	   is the page falling into shade as it passes under the crest. */
	.curve {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: var(--nav);
		pointer-events: none;
		filter: drop-shadow(0 -7px 14px rgba(16, 14, 40, 0.3));
	}
	.row {
		position: relative;
		height: var(--nav);
		display: grid;
		/* Sphere | Action | mark + quick | People | Asset */
		grid-template-columns: repeat(2, minmax(0, 1fr)) 136px repeat(2, minmax(0, 1fr));
		align-items: start;
	}
	.tab {
		grid-column: var(--column);
		grid-row: 1;
		translate: var(--shift, 0) 0;
	}
	a {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		min-height: var(--tap-min);
		text-decoration: none;
		/* Just under the curve at this icon's x. */
		padding-top: calc(var(--y, 20px) + 7px);
	}
	a:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: -2px;
		border-radius: var(--r-xs);
	}
	.glyph {
		display: grid;
		place-items: center;
		width: 44px;
		height: 30px;
		display: grid;
		color: var(--ink-3);
	}
	.glyph.on {
		color: var(--pop-ink);
		background: var(--gloss), var(--grad-pop);
		border-radius: 999px;
		box-shadow: var(--glow-pop);
	}
	.rail {
		width: 18px;
		height: 3px;
		border-radius: 3px;
		background: transparent;
	}
	.rail.on {
		background: var(--pop);
		box-shadow: var(--glow-pop);
	}
	.label {
		font-family: var(--font-display);
		font-size: 13.5px;
		font-weight: 600;
		line-height: 1.25;
		letter-spacing: 0.01em;
		color: var(--ink-2);
	}
	.label.on {
		font-weight: 700;
		color: var(--ink);
	}

	/* Three beads in an arc under the mark, clear of its halo: the two
	   outer ones sit beside it, the Game lowest, below it. Blue so they
	   read as actions against the tabs' plain glyphs. */
	.quick {
		grid-column: 3;
		grid-row: 1;
		justify-self: center;
		margin-top: 46px;
		display: flex;
		align-items: flex-start;
		gap: 14px;
	}
	.quick a {
		position: relative;
		width: 26px;
		min-height: 0;
		padding: 0;
	}
	/* A 44px target round a 26px bead. */
	.quick a::before {
		content: '';
		position: absolute;
		inset: -9px;
	}
	.quick a:nth-child(2) {
		margin-top: 7px;
	}
	.orb {
		width: 26px;
		height: 26px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 34% 22%, #a9c8ec 0%, #3d76ba 38%, #1e2a42 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.65),
			inset 0 -5px 8px -5px rgba(8, 26, 60, 0.7),
			0 0 0 2px rgba(255, 255, 255, 0.8),
			0 5px 10px -4px rgba(29, 72, 119, 0.9);
	}
	.quick a.red .orb {
		background: radial-gradient(circle at 34% 22%, #f2b0b0 0%, #c23a3a 38%, #4a1414 100%);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.65),
			inset 0 -5px 8px -5px rgba(60, 8, 8, 0.7),
			0 0 0 2px rgba(255, 255, 255, 0.8),
			0 5px 10px -4px rgba(119, 29, 29, 0.9);
	}
	/* Named in the desktop rail only. */
	.quick-label {
		display: none;
	}
	/* Current: the tabs' marigold, as a ring, and the label in ink. */
	.quick a.on .orb {
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.65),
			0 0 0 2px #ffffff,
			0 0 0 4px var(--pop),
			var(--glow-pop);
	}

	/* The mark sits on the crest, overlapping the curve it rises from:
	   a glass orb, with a halo so it reads as lifted off the bar. */
	.jot {
		grid-column: 3;
		grid-row: 1;
		justify-self: center;
		padding-top: 0;
		margin-top: -20px;
		width: 60px;
		height: 60px;
		border-radius: 50%;
		border: 3px solid transparent;
		background:
			radial-gradient(circle at 34% 20%, #ffffff 0%, #fbf9fc 52%, #ece4ef 100%) padding-box,
			conic-gradient(from 200deg, #9f3e49, #f2a93b, #6699ce, #b5a8a1, #9f3e49) border-box;
		align-items: center;
		justify-content: center;
		gap: 0;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -9px 13px -9px rgba(74, 52, 104, 0.45),
			0 0 0 5px rgba(255, 255, 255, 0.7),
			0 0 26px rgba(242, 169, 59, 0.45),
			0 12px 26px -8px rgba(154, 43, 59, 0.45);
	}
	/* Current: a marigold halo round the ring. */
	.jot[aria-current='page'] {
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0 0 4px #ffffff,
			0 0 0 7px rgba(242, 169, 59, 0.9),
			0 0 30px 8px rgba(242, 169, 59, 0.45),
			0 12px 26px -8px rgba(154, 43, 59, 0.45);
	}
	.jot img {
		display: block;
		width: 42px;
		height: 42px;
	}
	.jot-label {
		display: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		.jot {
			transition: box-shadow 140ms ease;
		}
	}

	@media (min-width: 48rem) {
		nav {
			grid-area: primary;
			height: auto;
			max-height: calc(100vh - 32px);
			max-height: calc(100dvh - 32px);
			padding: 9px;
			top: 16px;
			bottom: auto;
			overflow-y: auto;
			border: 1px solid var(--glass-line);
			border-radius: var(--r-md);
			background: var(--glass);
			box-shadow: var(--glass-shadow);
		}
		.curve,
		.frost,
		.aurora {
			display: none;
		}
		.row {
			display: flex;
			flex-direction: column;
			align-items: stretch;
			height: auto;
			gap: 3px;
		}
		.row a {
			display: flex;
			flex-direction: row;
			justify-content: flex-start;
			gap: 11px;
			padding: 0 13px;
			width: 100%;
			height: auto;
			min-height: 48px;
			border-radius: var(--r-sm);
			background: transparent;
			box-shadow: none;
			color: var(--ink-2);
			font-size: 16px;
			font-weight: 600;
		}
		.row a:hover {
			background: var(--wash-2);
		}
		.glyph,
		.glyph.on {
			color: inherit;
			filter: none;
		}
		.label,
		.label.on {
			font: inherit;
			color: inherit;
		}
		.rail {
			display: none;
		}
		.row a[aria-current='page'] {
			background: var(--tone-brand-tint);
			color: var(--app-accent-text);
		}
		.row .jot {
			min-height: 52px;
			margin: 0 0 4px;
		}
		.row .jot[aria-current='page'] {
			background: var(--gloss), linear-gradient(118deg, var(--tone-brand), #7a2f5c);
			color: #fff;
			box-shadow: 0 8px 18px -8px color-mix(in srgb, var(--tone-brand) 80%, transparent);
		}
		.jot[aria-current='page']:focus-visible {
			outline-color: #fff;
			outline-offset: -4px;
		}
		.jot img {
			width: 30px;
			height: 30px;
			background: var(--card);
			border-radius: 50%;
			padding: 2px;
		}
		.jot-label,
		.quick-label {
			display: block;
		}
		.quick {
			flex-direction: column;
			gap: 3px;
			margin-top: 6px;
			padding-top: 6px;
			border-top: 1px solid var(--line-3);
		}
		/* In the rail the three are plain rows, evenly spaced: no arc, and
		   the Game shows its red on the icon only, not as a filled orb. */
		.quick a {
			width: 100%;
		}
		.quick a:nth-child(2) {
			margin-top: 0;
		}
		.quick a::before {
			display: none;
		}
		.tab {
			translate: none;
		}
		.orb,
		.quick a.red .orb,
		.quick a.on .orb {
			width: 22px;
			height: 22px;
			background: transparent;
			box-shadow: none;
			color: inherit;
		}
		.quick a.red .orb {
			color: var(--tone-alert);
		}
		.quick-label,
		.quick a.on .quick-label {
			font: inherit;
			color: inherit;
		}
		.quick a.red:hover {
			background: var(--wash-2);
		}
	}
</style>
