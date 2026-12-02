<script>
	/**
	 * One end of a set of links, and everything at the other end.
	 *
	 * Ownership was a run of small capitals on the field with white rows
	 * under them. The small capitals were the part that said whose the
	 * rows were, and they were the part the eye skipped, so the links
	 * themselves went unseen. Here the name heads the panel the rows sit
	 * in, larger than they are, with what the link is ("owns 4") under
	 * it, and a line runs down from it beside the rows. Who holds what is
	 * read off the shape before a word of it.
	 *
	 * Rows inside sit flatter than on the open field, the way Expander
	 * asks of its rows, so the panel is the object and they are its parts.
	 *
	 * @type {{
	 *   title: string,
	 *   caption?: string,
	 *   icon?: string,
	 *   hue?: 'wine'|'blue'|'night',
	 *   href?: string|null,
	 *   aside?: string,
	 *   children: import('svelte').Snippet
	 * }}
	 *
	 * With `href`, the panel's head opens the record it is the panel of
	 * (an endeavor, an owner): the whole head, words and all, with an
	 * arrow to say so.
	 *
	 * `aside` is said on the right of the head, in red: on Action, the
	 * organization an endeavor belongs to (Robert, UX levels: "Each
	 * endeavor shows its organization on the right, in a distinct color").
	 */
	let {
		title,
		caption = '',
		icon = '',
		hue = 'wine',
		href = null,
		aside = '',
		children
	} = $props();
	import Icon from './Icon.svelte';
</script>

<section class="group">
	<svelte:element this={href ? 'a' : 'header'} {href} class="head" class:link={!!href}>
		{#if icon}<span class="tile {hue}" aria-hidden="true"><Icon name={icon} size={18} /></span>{/if}
		<span class="titles">
			<h2>{title}</h2>
			{#if caption}<span class="cap">{caption}</span>{/if}
		</span>
		{#if aside}<span class="aside">{aside}</span>{/if}
		{#if href}<span class="x" aria-hidden="true">›</span>{/if}
	</svelte:element>
	<div class="body">
		{@render children()}
	</div>
</section>

<style>
	.group {
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		padding: 14px 12px 12px;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 4px 12px;
		color: inherit;
		text-decoration: none;
	}
	.head .titles {
		flex: 1;
		min-width: 0;
	}
	.head .x {
		font-size: 20px;
		font-weight: 700;
		color: var(--ink-3);
	}
	.tile {
		width: 40px;
		height: 40px;
		flex: none;
		border-radius: var(--r-xs);
		display: grid;
		place-items: center;
		color: #ffffff;
		background: var(--gloss), var(--grad-wine);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.3),
			0 6px 14px -4px rgba(154, 43, 59, 0.45);
	}
	.tile.blue {
		background: var(--gloss), var(--grad-blue);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.3),
			0 6px 14px -4px rgba(45, 98, 163, 0.45);
	}
	.tile.night {
		background: var(--gloss), var(--grad-night);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.22),
			0 6px 14px -4px rgba(30, 42, 66, 0.45);
	}
	.titles {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 700;
		line-height: 1.2;
		color: var(--ink);
		overflow-wrap: anywhere;
	}
	.aside {
		flex: none;
		max-width: 42%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 700;
		color: var(--brand-wine);
	}
	.cap {
		font-size: 14px;
		color: var(--ink-3);
		margin-top: 1px;
	}
	/* The line from the name down beside what it holds. It starts under
	   the centre of the tile, so the rows hang off the name. */
	.body {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-left: 23px;
		padding-left: 14px;
		border-left: 2px solid color-mix(in srgb, var(--brand-wine) 38%, #ffffff);
		--pane-line: var(--line-3);
		--pane-shadow: 0 1px 2px rgba(20, 12, 80, 0.08);
	}
</style>
