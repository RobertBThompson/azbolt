<script>
	/**
	 * B8 — G2 AI & privacy.
	 *
	 * The product rule at the top is still true: AI never writes without
	 * you. The toggles below it are not saved yet. Placement activity and
	 * rules already have real screens.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note, Row } from '$lib/kit';
</script>

<svelte:head><title>AI & privacy · Chief</title></svelte:head>

<Screen back="/settings" nav={false}>
	<Banner
		t="ai"
		title="AI never writes without you"
		meta="This one cannot be switched off. It is the product."
	/>
	<Note>
		Remembering corrections and keeping voice recordings are not built yet. Those choices are not
		saved, and no toggle on this screen is in effect.
	</Note>
	<Row
		t="ai"
		href="/jot/history"
		title="Placement activity"
		meta="What Chief placed, from this account"
		trailing="›"
	/>
	<Btn primary={false} href="/jot/rules" label="Open jot placement rules" />
</Screen>
