<script>
	/**
	 * Stands in for a prototype screen when someone is signed in to their
	 * own records (lib/prototype.js), so made-up names and figures never
	 * sit next to real ones.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import Btn from './Btn.svelte';
	import Note from './Note.svelte';
</script>

<svelte:head><title>Not built yet · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<h1 class="head">Not built yet</h1>
	<Note>This screen is still a design sketch with made-up content, so it is kept away from your own records until it works.</Note>
	<Btn t="cool" href="/" label="Back to Home" />
	<Btn primary={false} href="/jot/history" label="Your jots" />
</Screen>

<style>
	.head {
		margin: 8px 0 4px;
		font-size: 26px;
		line-height: 1.2;
		color: var(--on-field);
	}
</style>
