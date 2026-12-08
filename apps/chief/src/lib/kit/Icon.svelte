<script>
	/**
	 * Inline stroke icons.
	 *
	 * Kept as paths in one file rather than files in static/: at this size
	 * each is a few dozen bytes, they inherit currentColor so they follow
	 * the tone they sit in, and bundling them means no second request and
	 * nothing to go missing from a cache.
	 *
	 * All drawn on a 24-grid with a 1.7 stroke so weights match across the
	 * set — the usual giveaway of icons assembled from several sources.
	 */
	/** @type {{ name: string, size?: number }} */
	let { name, size = 18 } = $props();

	/** Solid glyphs read as objects rather than diagrams at small sizes. */
	const solid = $derived(name.endsWith('-solid'));

	/** @type {Record<string, string>} */
	const PATHS = {
		// Throw it — a paper plane, mid-flight rather than at rest.
		throw: 'M21 3 10.5 13.5M21 3l-6.5 18-4-8.5L2 8.5 21 3Z',
		// Sphere it — one node joined to three, which is what placing is.
		sphere:
			'M12 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 22a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM19 22a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 5.5v6m0 0-5.5 5m5.5-5 5.5 5',
		// Task it — stacked layers, since a task is one of many.
		task: 'M12 2.5 2.5 7 12 11.5 21.5 7 12 2.5ZM2.5 12 12 16.5 21.5 12M2.5 17 12 21.5 21.5 17',
		today: 'M3 10.5 12 3l9 7.5M5.5 9v11.5h13V9',
		// Menu — three lines.
		menu: 'M4 6.5h16M4 12h16M4 17.5h16',
		// A globe: the sphere you are standing in.
		globe:
			'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM2.9 9h18.2M2.9 15h18.2M12 2.5c-2.4 2.4-3.6 5.5-3.6 9.5s1.2 7.1 3.6 9.5c2.4-2.4 3.6-5.5 3.6-9.5s-1.2-7.1-3.6-9.5Z',
		notes: 'M6 3.5h12v17H6v-17ZM9 8h6M9 12h6M9 16h3',
		// Calendar — a page with its two rings.
		calendar: 'M4 5.5h16v15H4v-15ZM4 10h16M8 3v4M16 3v4',
		// Game — a die showing three: the simulator, for later.
		game: 'M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5ZM8.5 8.5h.01M12 12h.01M15.5 15.5h.01',
		doc: 'M13.5 2.5H7a1.5 1.5 0 0 0-1.5 1.5v16A1.5 1.5 0 0 0 7 21.5h10a1.5 1.5 0 0 0 1.5-1.5V7.5l-5-5ZM13.5 2.5v5h5',
		action: 'M13 2.5 4 14h7l-1 7.5L20 10h-7l0-7.5Z',
		people:
			'M9 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5ZM2.5 20.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.75 3.75 0 0 1 0 7.3M18 14.9c2.1.6 3.5 2.3 3.5 4.6',
		asset: 'M12 2.5 21 7.5v9L12 21.5 3 16.5v-9L12 2.5ZM3 7.5l9 5 9-5M12 12.5v9',
		user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5',
		search: 'M11 18.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM16.5 16.5 21 21',
		mic: 'M12 2.5a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0v-6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
		keyboard: 'M3 6.5h18v11H3v-11ZM7 10h.01M11 10h.01M15 10h.01M17 13.5h.01M7 13.5h6.5',
		spark: 'M12 3l1.8 4.9L18.5 9.7l-4.7 1.8L12 16.4l-1.8-4.9L5.5 9.7l4.7-1.8L12 3Z',
		dash: 'M3.5 4.5h7v7h-7v-7ZM13.5 4.5h7v7h-7v-7ZM3.5 14.5h7v6h-7v-6ZM13.5 14.5h7v6h-7v-6Z',
		// Cash flow — a note, with the coin it stands for.
		cash: 'M2.5 6.5h19v11h-19v-11ZM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 9.5v.01M18 14.5v.01',
		// Liabilities — a statement with its lines, torn off at the foot.
		owed: 'M6 2.5h12v19l-3-2-3 2-3-2-3 2v-19ZM9 8h6M9 12h6',
		// Filled. A hairline person at 17px reads as a wireframe placeholder;
		// a solid silhouette reads as somebody.
		'user-solid':
			'M12 12.4a4.45 4.45 0 1 0 0-8.9 4.45 4.45 0 0 0 0 8.9ZM12 14.2c-4.3 0-7.3 2.5-7.3 5.6 0 .9.7 1.2 1.5 1.2h11.6c.8 0 1.5-.3 1.5-1.2 0-3.1-3-5.6-7.3-5.6Z',
		// Call — a handset, so it reads as "phone" at 16px.
		phone:
			'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8.1 9.5a16 16 0 0 0 6.4 6.4l1.1-1.1a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2Z',
		// Message — a bubble; sms: hands this to the Messages app.
		message: 'M4.5 4.5h15A2 2 0 0 1 21.5 6.5v9a2 2 0 0 1-2 2H8l-4.5 3.5V6.5A2 2 0 0 1 4.5 4.5ZM8 9.5h8M8 13h5',
		// Email — an envelope; mailto: opens the default mail app.
		mail: 'M3.5 6.5h17v11h-17v-11ZM3.5 6.5 12 13l8.5-6.5',
		// A Rule — a shield: a boundary that must hold.
		rule: 'M12 2.8 20 6.4v6.2c0 5.1-3.5 8.4-8 9.6-4.5-1.2-8-4.5-8-9.6V6.4L12 2.8Z',
		plus: 'M12 5v14M5 12h14',
		check: 'M5 12.5l4.5 4.5L19 7',
		chev: 'M9.5 5.5 16 12l-6.5 6.5',
		close: 'M6 6l12 12M18 6 6 18',
		// Pin to Front — a thumbtack; filled once pinned.
		pin: 'M9 3.5h6M10 3.5v6l-3 4h10l-3-4v-6M12 13.5v7',
		'pin-solid':
			'M8.5 2.5h7a.8.8 0 0 1 0 1.6h-.9v5.2l2.8 3.6c.4.5 0 1.3-.6 1.3h-4v6.3a.8.8 0 0 1-1.6 0v-6.3h-4c-.6 0-1-.8-.6-1.3l2.8-3.6V4.1h-.9a.8.8 0 0 1 0-1.6Z'
	};
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill={solid ? 'currentColor' : 'none'}
	stroke={solid ? 'none' : 'currentColor'}
	stroke-width="1.7"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	<path d={PATHS[name] ?? ''} />
</svg>

<style>
	svg {
		display: block;
		flex: none;
	}
</style>
