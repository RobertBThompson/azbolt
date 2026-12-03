<script>
	/**
	 * F0 Shell — SH3 Notifications inbox.
	 *
	 * Incoming notices are not built yet. This used to show sample
	 * placements, a failed calendar sync and a change by a fictional
	 * person; those are gone so the inbox does not look live.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
</script>

<svelte:head><title>Notifications · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<Banner title="Notifications" meta="Not built yet" />
	<Banner t="warm" title="This is not an inbox yet" meta="Notices are not delivered here, so an empty screen does not mean nothing needs you." />
	<Note>
		Chief does not send or collect notices yet: no task, calendar or ownership alert will appear
		on this screen. Look at your tasks and calendar directly.
	</Note>
	<Btn t="cool" href="/work" label="Open Work" />
	<Btn primary={false} href="/work/calendar" label="Open Calendar" />
</Screen>
