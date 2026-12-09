<script>
	/**
	 * One expanding row: Method modules and issue-breakdown rows.
	 * @type {{ cls: 'module' | 'issue-row', open?: boolean, head: import('svelte').Snippet, children: import('svelte').Snippet }}
	 */
	let { cls, open = false, head, children } = $props();
	// svelte-ignore state_referenced_locally
	let isOpen = $state(open);
</script>

<div class={cls} class:open={isOpen}>
	<button type="button" aria-expanded={isOpen} onclick={() => (isOpen = !isOpen)}>
		{@render head()}<span class="chev" aria-hidden="true">▾</span>
	</button>
	<div class={cls === 'module' ? 'm-body' : 'issue-body'}>{@render children()}</div>
</div>
