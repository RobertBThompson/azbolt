<script>
	/**
	 * Onboarding — what to focus on first.
	 *
	 * A preference for the next step only. It is not saved on the account.
	 * Personal pre-selects a Personal organization; Business pre-selects
	 * a Company.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note, Seg } from '$lib/kit';

	/** 0 = personal, 1 = business */
	let focus = $state(0);

	function continueOn() {
		const kind = focus === 1 ? 'B' : 'C';
		goto(`/onboarding/sphere?kind=${kind}`);
	}
</script>

<svelte:head><title>Your focus · Chief</title></svelte:head>

<Screen back="/onboarding/welcome" nav={false}>
	<Banner title="Where do you want to start?" meta="You can add the other side later." />
	<Seg a="Personal" b="Business" t="cool" bind:active={focus} />
	<Note>This choice is only used to pre-select the next screen. It is not saved as a setting.</Note>
	<Btn t="cool" label="Continue" onclick={continueOn} />
</Screen>
