<script>
	/**
	 * A compact "+" that adds to the list it sits above, at its top right.
	 * The words are for assistive tech and the tooltip; the glyph is the
	 * button.
	 */
	/** @type {{ href: string, label: string }} */
	let { href, label } = $props();
</script>

<div class="add-row">
	<a class="add" {href} aria-label={label} title={label}>+</a>
</div>

<style>
	.add-row {
		display: flex;
		justify-content: flex-end;
		margin: -4px 0 -6px;
	}
	.add {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--grad-pop);
		color: var(--pop-ink);
		font-family: var(--font-display);
		font-size: 28px;
		font-weight: 700;
		line-height: 1;
		text-decoration: none;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.7),
			0 0 0 2px rgba(255, 255, 255, 0.8),
			var(--glow-pop);
	}
	.add:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 3px;
	}
</style>
