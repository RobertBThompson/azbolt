<script>
	/**
	 * The Game: the red circle under Home. The scenario simulator ("Oregon
	 * Trail" for a Chief, with the Sphere as the objective) comes later;
	 * this page only says so.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
</script>

<svelte:head><title>Game · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<Banner title="Game" meta="Not built yet" />
	<Note>
		The simulator is coming later. It will play out scenarios for your spheres, organizations and
		assets. Nothing here is saved or changed yet.
	</Note>
	<Btn t="cool" href="/" label="Back to Home" />
</Screen>
