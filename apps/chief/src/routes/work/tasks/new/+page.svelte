<script>
	/**
	 * B3 Work — W7 New task.
	 * The same short Task It form used on Home: a title and Now / Soon /
	 * Later, with organization, people, assets and sphere carried over
	 * from Sphere It as chips. Further fields stay behind More details.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { currentBook } from '$lib/assets.js';
	import { work } from '$lib/state.svelte.js';
	import TaskIt from '$lib/TaskIt.svelte';

	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const q = $page.url.searchParams;
	const fromJot = q.get('jot') ?? '';
	const people = (q.get('who') ?? '')
		.split(',')
		.map((id) => id.trim())
		.filter((id) => Object.hasOwn(work.people, id));
	const assets = (q.get('asset') ?? '')
		.split(',')
		.map((id) => id.trim())
		.filter(Boolean);
	const askedOrg = q.get('org') ?? '';
	const askedEndeavor = q.get('endeavor') ?? '';
	const org = Object.hasOwn(ORGS, askedOrg)
		? askedOrg
		: work.endeavors[askedEndeavor]?.org && Object.hasOwn(ORGS, work.endeavors[askedEndeavor].org)
			? work.endeavors[askedEndeavor].org
			: '';
	const sphere = q.get('sphere') ?? '';
	const name = q.get('name') ?? '';
	const endeavor = Object.hasOwn(work.endeavors, q.get('endeavor') ?? '') ? String(q.get('endeavor')) : '';

	/** @param {string} id */
	function done(id) {
		goto(returnTo($page.url, `/work/tasks/${id}`));
	}
</script>

<svelte:head><title>New task · Chief</title></svelte:head>

<Screen
	back={returnTo($page.url, fromJot ? `/jot/${fromJot}/sphere` : '/work')}
	backLabel={fromJot ? 'Back to the jot' : crumbLabel(returnTo($page.url, '/work'), 'Back to Work')}
	nav={false}
>
	<TaskIt {name} jotId={fromJot} {org} {people} {assets} {sphere} {endeavor} ondone={done} />
</Screen>
