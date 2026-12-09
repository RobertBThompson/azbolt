<script>
	import { ui } from '$lib/state/ui.svelte.js';
</script>

<div class="toast" class:show={ui.toastShow} role="status">{ui.toastMsg}</div>
