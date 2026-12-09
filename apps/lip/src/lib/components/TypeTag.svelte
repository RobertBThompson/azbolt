<script>
	import { isProvisional } from '$lib/logic/measure.js';
	/** @type {{ type: string, label?: string, coverage?: number }} */
	let { type, label, coverage } = $props();
</script>

<span class="tag tag-{type.toLowerCase()}">{label ?? type}</span>{#if isProvisional(coverage)}
	<span class="tag tag-provisional">Provisional</span>{/if}
