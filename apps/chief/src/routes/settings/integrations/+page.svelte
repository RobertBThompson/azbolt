<script>
	/**
	 * B8 — integrations.
	 *
	 * No calendar, contacts or file storage is connected. This page used
	 * to show a fake last-synced time; it no longer does.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note, Row } from '$lib/kit';
</script>

<svelte:head><title>Integrations · Chief</title></svelte:head>

<Screen back="/settings" nav={false}>
	<Banner title="Integrations" meta="Not built yet" />
	<Note>
		Chief cannot connect a calendar, contacts or file storage yet. Nothing is synced, and no
		account is linked from this screen.
	</Note>
	<Row href="/settings/integrations/calendar" title="Calendar" meta="Not built yet" trailing="›" />
	<Row title="Contacts" meta="Not built yet" />
	<Row title="File storage" meta="Not built yet" />
</Screen>
