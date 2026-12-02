<script>
	/**
	 * Business plans. Signed in, the list of the account's own plans is
	 * real (2 Dec): plans in two points, sections, and paragraphs pushed
	 * out to endeavors and assets, under each sphere. The design screens
	 * below it (talking a plan out, finance, gaps) are not built, and say
	 * so rather than put sample records beside an account's own. Signed
	 * out, the design shows with samples.
	 */
	import NotBuilt from '$lib/shell/NotBuilt.svelte';
	import { page } from '$app/state';
	import { session } from '$lib/session.svelte.js';

	let { children } = $props();
</script>

{#if session.signedIn && page.url.pathname !== '/sphere/plans'}
	<NotBuilt
		title="Business plans"
		back="/sphere"
		will="Talking a plan out, the finance pages and the gap checks will live here. The Sphere Game too."
		meanwhile={[
			{
				href: '/sphere/plans',
				title: 'Your business plans',
				meta: 'Two points per sphere, then sections, then push a paragraph out'
			}
		]}
	/>
{:else}
	{@render children()}
{/if}
