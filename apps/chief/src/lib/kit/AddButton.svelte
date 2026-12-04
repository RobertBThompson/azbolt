<script>
	/**
	 * "+" that adds to what it sits beside. With `title`, it is the screen's
	 * heading row: the title on the left and the "+" right beside it, so it
	 * reads "add an asset". Without, it is just the button, for the caller
	 * to place (People puts it beside the People / Organizations switch).
	 * The glyph is drawn, not typed, so it sits dead centre at any size.
	 */
	/** @type {{ href: string, label: string, title?: string }} */
	let { href, label, title = '' } = $props();
</script>

{#snippet plus()}
	<a class="add" {href} aria-label={label} title={label}>
		<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
			<path d="M9 2.5v13M2.5 9h13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
		</svg>
	</a>
{/snippet}

{#if title}
	<div class="head">
		<h1>{title}</h1>
		{@render plus()}
	</div>
{:else}
	{@render plus()}
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 2px 2px 0;
	}
	h1 {
		margin: 0;
		font-family: var(--font-display);
		font-size: var(--fs-xl);
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.015em;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.add {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--pop);
		color: var(--pop-ink);
		text-decoration: none;
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.55),
			0 4px 10px -4px rgba(16, 14, 40, 0.55);
	}
	.add:hover {
		filter: brightness(1.05);
	}
	.add:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 3px;
	}
</style>
