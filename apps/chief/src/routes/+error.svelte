<script>
	/**
	 * What a screen shows when its record is not there.
	 *
	 * The detail screens used to put a different record in place of one
	 * they could not find, which is worse than any error: it looks right
	 * and is wrong. Now they stop here instead, and say so plainly, with a
	 * way back to the list the record would have been in.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Btn, Note } from '$lib/kit';
	import { page } from '$app/stores';

	const missing = $derived($page.status === 404);

	/** @type {Record<string, string>} */
	const SHELF = { '/records/assets/in': '/records/assets', '/work/tasks': '/work' };

	/**
	 * The list above the record: the route up to its first parameter, so
	 * /records/assets/[id]/proof goes back to /records/assets.
	 */
	const back = $derived.by(() => {
		const route = $page.route.id;
		if (!route) return '/';
		const cut = route.indexOf('/[');
		const up = cut >= 0 ? route.slice(0, cut) : route.slice(0, route.lastIndexOf('/'));
		// Two of those have no list of their own; go to the one they are in.
		return SHELF[up] ?? (up || '/');
	});
</script>

<svelte:head>
	<title>{missing ? 'Not found' : 'Something went wrong'} · Chief</title>
</svelte:head>

<Screen {back}>
	{#if missing}
		<PageHead
			eyebrow="Not found"
			title="We couldn't find that record"
			meta={$page.error?.message && $page.error.message !== 'Not Found'
				? $page.error.message
				: 'There is nothing at this address.'}
		/>
		<Note
			>Nothing else has been shown in its place. It may have been removed, or the link may be wrong.</Note
		>
	{:else}
		<PageHead
			eyebrow="Error {$page.status}"
			title="Something went wrong"
			meta={$page.error?.message ?? 'This screen could not be shown.'}
		/>
	{/if}
	<Btn t="warm" href={back} label={back === '/' ? 'Go to Home' : 'Go back'} />
	{#if back !== '/'}<Btn primary={false} href="/" label="Go to Home" />{/if}
</Screen>
