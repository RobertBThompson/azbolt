<script>
	/**
	 * Open work blocks used to be a sample screen of invented openings.
	 * Finding free time and placing a task into it is not built yet.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Open blocks · Chief</title></svelte:head>

<Screen back="/work/calendar" nav={false}>
	<Banner t="cool" title="Open work blocks" meta="Not built yet." />
	<Note>
		The calendar now shows the dates already in your records. Finding an
		open block and putting a task into it has not been built.
	</Note>
</Screen>
