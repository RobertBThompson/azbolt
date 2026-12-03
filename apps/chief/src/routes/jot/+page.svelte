<script>
	/**
	 * F2 Capture — Q1 Quick Jot.
	 * No category picker anywhere on this screen: classification is the
	 * machine's job, and the user's job is to say the thing before they
	 * forget it.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Hero, Banner, Field, Seg, Appr, Alert, Row, Btn } from '$lib/kit';
	import { goto } from '$app/navigation';
import { status } from '$lib/state.svelte.js';
	import { throwJot } from '$lib/live.js';
	import { page } from '$app/stores';

	let mode = $state(1);
	let text = $state('');
	let busy = $state(false);
	async function throwIt() {
		if (!text.trim() || busy) return;
		busy = true;
		const id = await throwJot(text);
		busy = false;
		if (id) goto(`/jot/${id}/sphere`);
	}
	// QS1-QS3 are states of this screen, not separate destinations. They are
	// design sketches with made-up content, so a signed-in account only ever
	// gets the real one.
	const live = $derived(status.source === 'live');
	const view = $derived(live ? 'default' : ($page.url.searchParams.get('state') ?? 'default'));
</script>

<svelte:head><title>Quick Jot · Chief</title></svelte:head>

<Screen>
	{#if view === 'empty'}
		<!-- A teaching moment, not a blank screen. The example is deliberately
		     a compound sentence, because that is the whole trick. -->
		<Hero
			t="ai"
			title="Your first jot"
			meta="Say or type one sentence. A task, a name, a receipt, an idea — anything."
		/>
		<Banner
			t="ai"
			title="Try something like"
			meta="“Call Mum on Sunday and pay the Azbolt invoice”"
		/>
		<Btn t="ai" href="/jot/listening" label="Start with voice" />
		<Btn primary={false} href="/jot" label="Type instead" />
	{:else if view === 'populated'}
		<Banner t="ai" title="4 placements ready" meta="From one six-second jot." />
		<Appr
			title="Task · Call my daughter"
			meta="Personal · linked to Daughter"
			confidence="97%"
			index={1}
			total={3}
		/>
		<Appr
			title="Calendar · 7:00–7:20 PM"
			meta="Tonight · personal block"
			confidence="94%"
			index={2}
			total={3}
		/>
		<Appr
			title="Task · Talk to Carmen"
			meta="Azbolt · linked to Carmen"
			confidence="91%"
			index={3}
			total={3}
		/>
		<Btn t="ai" href="/jot/review" label="Approve 4 placements" />
	{:else if view === 'offline'}
		<!-- Capture and analysis are separated so the failure is partial. -->
		<Alert title="No connection" meta="Analysis needs the network. Your words are safe." />
		<Banner
			t="ai"
			title="Saved on this phone"
			meta="2 jots queued. They will be analyzed when you reconnect."
		/>
		<Row t="ai" title="6:12 PM jot" meta="11 words · queued" trailing="Queued" />
		<Row t="ai" title="4:40 PM jot" meta="23 words · queued" trailing="Queued" />
		<Btn t="ai" label="Retry now" />
	{:else}
		<Banner
			t="ai"
			title="What is on your mind?"
			meta={live ? 'Type it. One jot can hold several things.' : 'Type it or say it. One jot can hold several things.'}
		/>
		<!-- Two lines, not one: a jot is meant to hold several things, and a
		     single-line box silently argues for a single thought. -->
		<Field
			label="Jot"
			lines={2}
			placeholder="Type a thought. One line is enough."
			bind:value={text}
		/>
		{#if !live}
			<Seg
				t="ai"
				a="Voice"
				b="Text"
				bind:active={mode}
				onpick={(i) => i === 0 && goto('/jot/listening')}
			/>
		{/if}
		<!-- No Analyze button. Throwing is the whole of this screen; what
		     happens to a jot afterwards is Sphere It's business, and a
		     second verb here asked people to decide at the one moment the
		     stage exists to let them not decide. -->
		<Btn t="cool" label={busy ? 'Throwing.' : 'Throw it'} onclick={throwIt} disabled={!text.trim() || busy} />
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	{/if}
</Screen>
