<script>
	/**
	 * "+ Outside organization": a name-only add beside a lender or payee
	 * picker (plan 5a). The organization is marked outside, so it stays out
	 * of the Organizations list and the sphere views unless asked for, and
	 * it never gets a person. Picks the new one once made.
	 */
	import { Btn, Field } from '$lib/kit';
	import { addOutsideOrg } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';

	/** @type {{ onadded: (id: string) => void, what?: string }} */
	let { onadded, what = 'organization' } = $props();
	let open = $state(false);
	let name = $state('');
	let busy = $state(false);

	async function add() {
		if (!name.trim() || busy) return;
		busy = true;
		const id = await addOutsideOrg(name);
		busy = false;
		if (id) {
			onadded(id);
			name = '';
			open = false;
		}
	}
</script>

{#if status.source === 'live'}
	<button type="button" class="add" aria-expanded={open} onclick={() => (open = !open)}>
		{open ? 'Cancel' : '+ Outside organization'}
	</button>
	{#if open}
		<form
			class="quick"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<Field label="Name" placeholder="For example: First Bank" hint="A {what} from outside your world. A name is enough." bind:value={name} />
			<Btn t="cool" primary={false} type="submit" label={busy ? 'Adding…' : 'Add and choose it'} disabled={!name.trim() || busy} />
		</form>
	{/if}
{/if}

<style>
	.add {
		align-self: flex-start;
		min-height: 32px;
		padding: 0 6px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.quick {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
</style>
