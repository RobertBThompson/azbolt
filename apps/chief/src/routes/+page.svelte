<script>
	import { inOrder, isLate, taskLine } from '$lib/work.js';
	import { work, kept as tasksKept, open as openWork } from '$lib/work.svelte.js';
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Expander, Icon, Row, SourceNote, StateSwitch, Stats } from '$lib/kit';
	import { jots, kept, load, ready, retry, throwJot, waiting } from '$lib/jots.svelte.js';
	import { page } from '$app/stores';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import Worth from '$lib/report/Worth.svelte';
	import ShareWork from '$lib/report/ShareWork.svelte';

	const viewId = 'home-view';
	let view = $state(0);
	/** 0 = text, 1 = voice. Text is first because it needs no permission. */
	let input = $state(0);
	let draft = $state('');

	const canThrow = $derived(draft.trim().length > 0);
	function throwIt() {
		if (!canThrow) return;
		throwJot(draft);
		draft = '';
	}
	/**
	 * Enter throws; Shift+Enter starts a new line (UX levels, Level 1).
	 * A key pressed while an input method is still composing a word is
	 * that word's, not a throw.
	 * @param {KeyboardEvent} e
	 */
	function onKey(e) {
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
		e.preventDefault();
		throwIt();
	}
	/* The queue is read once when Home opens; a jot thrown after that
	   joins it without another round trip. */
	$effect(() => {
		if (!jots.loaded) load();
		openWork();
	});

	const now = new Date();
	const hour = now.getHours();
	const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
	const greetLead = $derived(greeting.slice(0, greeting.lastIndexOf(' ') + 1));
	const greetLast = $derived(greeting.slice(greeting.lastIndexOf(' ') + 1));
	const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
	const date = now.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

	const nowTasks = $derived(inOrder(work.tasks.filter((t) => t.state === 'Now')));
	/** The jot just sphered: Task it opens on it, ringed, so it is plain where it went. */
	const sphered = $derived($page.url.searchParams.get('sphered') ?? '');
	/** The task just made from a jot, shown ringed at the head of Task it. */
	const tasked = $derived(work.tasks.find((t) => t.id === $page.url.searchParams.get('tasked')));
	/** @param {import('$lib/work.js').Task} t */
	const taskedLine = (t) => {
		const e = work.endeavors.find((x) => x.id === t.endeavor);
		const o = e ? work.orgs.find((x) => x.id === e.organization) : null;
		/* "General" alone does not say whose: name them. */
		const under = e?.general && o ? `General, ${o.self ? 'yours' : o.name}` : (e?.name ?? '');
		return ['Made a task', t.state, under].filter(Boolean).join(' · ');
	};
	/** @param {{ organization: string, sphere: string }} j */
	const filedLine = (j) =>
		[
			work.orgs.find((o) => o.id === j.organization)?.name ?? '',
			j.sphere ? sphereOf(j.sphere).label : 'no sphere chosen'
		]
			.filter(Boolean)
			.join(' · ');
	const lateTasks = $derived(inOrder(work.tasks.filter((t) => isLate(t))));

	/**
	 * What the second line says. It used to name an overdue task and two
	 * appointments, neither of which Chief holds: tasks are not saved and
	 * there is no calendar. Until there is something true to put here,
	 * the line says what the app is for.
	 * @type {{ text: string, tone: string }}
	 */
	const lead = { text: 'Capture thoughts. Organize life. Live fully.', tone: 'neutral' };
</script>

<svelte:head><title>Today · Chief</title></svelte:head>

<Screen horizon>
	<div class="home-top">
		<div class="home-switch">
			<StateSwitch
				a="Jot"
				b="Dash"
				aIcon="spark"
				bIcon="dash"
				id={viewId}
				label="Home view"
				bind:active={view}
			/>
		</div>

		<header class="hello">
			<p class="eyebrow hello-date">{weekday} · {date}</p>
			<h1>{greetLead}<span class="pop-word">{greetLast}</span></h1>
			<p class="lead" class:urgent={lead.tone === 'alert'}>{lead.text}</p>
		</header>
	</div>

	<div
		class="jot-panel"
		role="tabpanel"
		id="{viewId}-panel-0"
		aria-labelledby="{viewId}-tab-0"
		hidden={view !== 0}
	>
		<div class="stages">
			<Expander
				label="Throw it"
				icon="throw"
				t="brand"
				lead
				lede="Get it down. Enter throws it; Shift+Enter starts a new line."
			>
				<div class="composer">
					{#if input === 0}
						<textarea
							rows="3"
							bind:value={draft}
							onkeydown={onKey}
							enterkeyhint="send"
							aria-label="Jot text"
							placeholder="I need to call my daughter. Oh and I need to talk to Carmen ASAP."
						></textarea>
					{:else}
						<p class="listening">Voice capture is not built yet. Type it for now.</p>
					{/if}

					<div class="tools">
						<div class="modes" role="group" aria-label="How to capture">
							<button
								type="button"
								class="mode"
								class:on={input === 0}
								aria-pressed={input === 0}
								onclick={() => (input = 0)}
							>
								<Icon name="keyboard" size={17} />
								<span>Text</span>
							</button>
							<button
								type="button"
								class="mode"
								class:on={input === 1}
								aria-pressed={input === 1}
								onclick={() => (input = 1)}
							>
								<Icon name="mic" size={17} />
								<span>Voice</span>
							</button>
						</div>

						{#if input === 0}
							<button class="go" type="button" disabled={!canThrow} onclick={throwIt}>
								<Icon name="throw" size={18} />
								Throw it
							</button>
						{:else}
							<button class="go" type="button" disabled>
								<Icon name="mic" size={18} />
								Speak
							</button>
						{/if}
					</div>
					{#if jots.loaded && !kept()}
						<p class="caveat">
							{jots.source === 'anon'
								? 'Signed out, so a jot is kept only until you close Chief.'
								: 'No server, so a jot is kept only until you close Chief.'}
						</p>
					{/if}
				</div>
			</Expander>

			<div class="rest">
				<Expander
					label="Sphere it"
					icon="sphere"
					t="cool"
					count={waiting().length}
					lede="Group your thoughts"
					open={waiting().length > 0}
				>
					{#if jots.source === 'error'}
						<SourceNote source="error" error={jots.error} onretry={load} />
					{/if}
					{#each waiting() as jot (jot.id)}
						{#if jot.state === 'failed'}
							<div class="unsaved">
								<p class="ut">{jot.text}</p>
								<p class="um">Not saved. {jot.fault}</p>
								<button type="button" onclick={() => retry(jot.id)}>Try again</button>
							</div>
						{:else}
							<Row
								t="cool"
								href="/jot/{jot.id}/sphere"
								title={jot.text}
								meta={jot.state === 'saving' ? 'Saving…' : jot.meta}
								trailing="›"
							/>
						{/if}
					{/each}
					{#if jots.loaded && jots.source !== 'error' && waiting().length === 0}
						<Blank>Nothing waiting. A jot you throw lands here.</Blank>
					{/if}
				</Expander>

				<Expander
					label="Task it"
					icon="task"
					t="warm"
					count={ready().length}
					lede="Turn into action"
					open={!!sphered || !!tasked}
				>
					<!-- The queue for action next (Robert, 1 Dec): each sphered jot
					     waits here until it is made a task or set aside. -->
					{#if tasked}
						<Row
							t="cool"
							href="/work/tasks/{tasked.id}"
							title={tasked.name}
							meta={taskedLine(tasked)}
							trailing="›"
							marked
						/>
					{/if}
					{#each ready() as jot (jot.id)}
						<Row
							t="warm"
							href="/jot/{jot.id}"
							title={jot.text}
							meta={filedLine(jot)}
							trailing="›"
							marked={jot.id === sphered}
						/>
					{:else}
						<Blank>Nothing waiting. Sphere a jot and it waits here for what comes next.</Blank>
					{/each}
				</Expander>
			</div>
		</div>
	</div>
	<div
		class="dash-panel"
		role="tabpanel"
		id="{viewId}-panel-1"
		aria-labelledby="{viewId}-tab-1"
		hidden={view !== 1}
	>
		<p class="eyebrow date">{weekday} · {date}</p>

		<!-- The main report widget (UX levels, "Reports"): read only, and
		     following the sphere being looked through. -->
		<Worth href="/records?view=worth" />
		<!-- Share and work for the sphere in view (stakes and sight, step 6):
		     what those here hold of other organizations, what their tasks
		     added, and what the open ones would. Shown only with something
		     to say. -->
		<ShareWork />

		<!--
			Every count here but the jot queue was a made-up number, and
			the two rows under them were appointments Chief does not hold.
			What is left is what Chief can answer today.
		-->
		{#if tasksKept()}
			<Stats
				items={[
					[String(waiting().length), 'To sphere'],
					[String(nowTasks.length), 'To do now'],
					[String(lateTasks.length), 'Late']
				]}
			/>
			{#each lateTasks.slice(0, 3) as t (t.id)}
				<Row
					t="alert"
					href="/work/tasks/{t.id}"
					title={t.name}
					meta={taskLine(t, work.endeavors)}
					trailing="›"
				/>
			{/each}
		{:else}
			<Stats items={[[String(waiting().length), 'To sphere']]} />
			<Blank>Sign in and your own tasks are counted here beside your jots.</Blank>
		{/if}

		<Row
			t="cool"
			href="/opportunities"
			title="What Chief could notice"
			meta="A sketch of the idea, on sample records"
			trailing="›"
		/>
	</div>
</Screen>

<style>
	.home-top,
	.dash-panel:not([hidden]) {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.jot-panel {
		container-type: inline-size;
	}
	.stages,
	.rest {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
	}

	.hello {
		padding: 6px 2px 0;
		margin-bottom: 11px;
	}
	.hello-date {
		display: none;
	}
	/* The one line of display type on the screen, set heavy enough to
	   hold against the sunrise behind it. */
	.hello h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 33px;
		line-height: 1.08;
		letter-spacing: -0.018em;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.lead {
		margin: 5px 0 0;
		font-size: 15px;
		font-weight: 500;
		line-height: 1.4;
		color: var(--on-field-2);
		text-shadow: 0 1px 10px rgba(24, 16, 80, 0.4);
	}
	/* Still the attention tone, lifted to carry on the field. */
	.lead.urgent {
		color: #ffd9ad;
		font-weight: 600;
	}
	.date {
		margin: 0 2px;
		color: var(--on-field-2);
	}

	/* A light object held inside the coloured panel: lit along its top,
	   shaded underneath, with the panel's own shadow falling on it. */
	.composer {
		border: 1px solid rgba(255, 255, 255, 0.95);
		border-radius: var(--r-md);
		background: linear-gradient(180deg, #ffffff 0%, #fbf9ff 55%, #f1edfc 100%);
		padding: 6px;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -12px 18px -14px rgba(86, 66, 170, 0.3),
			0 12px 26px -12px rgba(24, 4, 50, 0.7);
	}
	.composer:focus-within {
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -12px 18px -14px rgba(86, 66, 170, 0.3),
			0 0 0 3px rgba(255, 255, 255, 0.45),
			0 12px 26px -12px rgba(24, 4, 50, 0.7);
	}
	textarea {
		display: block;
		width: 100%;
		border: 0;
		background: transparent;
		padding: 12px 12px 6px;
		font-family: inherit;
		font-size: 17px;
		line-height: 1.45;
		color: var(--ink);
		resize: none;
	}
	textarea:focus {
		outline: none;
	}
	textarea::placeholder {
		color: var(--ink-4);
	}
	/* The one caveat on this screen, where the promise is made rather
	   than on a settings page nobody opens. */
	/* A jot the server refused stays on screen with its words intact. */
	.unsaved {
		padding: 13px 15px;
		border: 1px solid color-mix(in srgb, var(--tone-alert) 45%, #ffffff);
		border-radius: var(--r-sm);
		background: color-mix(in srgb, var(--tone-alert) 10%, #ffffff);
	}
	.unsaved .ut {
		margin: 0;
		font-size: 16.5px;
		font-weight: 600;
		color: var(--ink);
	}
	.unsaved .um {
		margin: 4px 0 0;
		font-size: 14px;
		color: var(--ink-2);
	}
	.unsaved button {
		margin-top: 9px;
		min-height: 40px;
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
	}
	.caveat {
		margin: 10px 2px 0;
		font-size: 13.5px;
		line-height: 1.35;
		color: var(--label-ink, var(--ink-3));
	}
	.listening {
		margin: 0;
		padding: 15px 12px 10px;
		font-size: 16px;
		line-height: 1.5;
		color: var(--ink-3);
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 7px;
		padding: 4px 4px 4px;
	}
	.modes {
		display: flex;
		gap: 7px;
	}
	/* Each a pill of its own rather than two halves of a grey track. */
	.mode {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 42px;
		padding: 0 13px;
		border: 1px solid var(--line-2);
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #f6f3fd 100%);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 2px 6px -2px rgba(60, 44, 140, 0.3);
		font-family: inherit;
		font-size: 15.5px;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.mode.on {
		border-color: color-mix(in srgb, var(--tone-brand) 42%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-brand-tint) 100%);
		color: var(--tone-brand);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0 0 3px color-mix(in srgb, var(--tone-brand) 13%, transparent),
			0 4px 10px -3px color-mix(in srgb, var(--tone-brand) 50%, transparent);
	}
	.go {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 16px;
		border: 0;
		border-radius: 999px;
		background: var(--gloss), linear-gradient(118deg, #4b8dd3 0%, #2f6aa8 45%, #204d7b 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 0 0 1px rgba(32, 77, 123, 0.35),
			0 10px 20px -8px rgba(32, 77, 123, 0.9);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 700;
		letter-spacing: 0.01em;
		text-decoration: none;
		text-shadow: 0 1px 2px rgba(10, 30, 60, 0.4);
		cursor: pointer;
	}
	/* Disabled reads as waiting, not as a different colour of button:
	   the same pill in unlit glass. */
	.go:disabled {
		background: linear-gradient(180deg, #ebe7f8 0%, #dcd6f0 100%);
		color: #6a6592;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.9),
			inset 0 0 0 1px rgba(86, 66, 170, 0.14);
		text-shadow: none;
		cursor: default;
	}
	.mode:focus-visible,
	.go:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}

	/* 360px phones: the three controls only share a line if each gives
	   up a little padding. */
	@media (max-width: 23.5rem) {
		.modes {
			gap: 5px;
		}
		.mode {
			padding-inline: 10px;
			font-size: 15px;
		}
		.go {
			padding-inline: 13px;
			font-size: 15px;
		}
	}

	@media (min-width: 48rem) {
		.home-top {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas: 'greeting switch';
			align-items: start;
			gap: 18px;
			padding: clamp(20px, 2.5vw, 32px);
			margin-bottom: 11px;
			/* Smoke, not paper: the greeting stays white on the field at
			   every width, and the sunrise shows through behind it. */
			border: 1px solid var(--smoke-line);
			border-radius: var(--r-lg);
			background: rgba(26, 18, 92, 0.16);
			box-shadow: var(--smoke-shadow);
		}
		.home-switch {
			grid-area: switch;
		}
		.hello {
			grid-area: greeting;
			margin: 0;
			padding: 0;
		}
		.hello-date {
			display: block;
			margin: 0 0 9px;
			color: var(--on-field-2);
		}
		.hello h1 {
			font-size: clamp(2.25rem, 3.6vw, 3.1rem);
		}
		.lead {
			margin-top: 8px;
			font-size: 16.5px;
		}
		.dash-panel .date {
			display: none;
		}
		.stages,
		.rest {
			gap: 18px;
		}
		.composer {
			padding: 8px;
		}
		textarea,
		.listening {
			min-height: 8rem;
			padding: 14px;
			font-size: 18px;
		}
		textarea {
			resize: vertical;
		}
		textarea::placeholder {
			color: var(--ink-3);
		}

		@container (min-width: 42rem) {
			.stages {
				grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
				align-items: start;
				gap: 20px;
			}
		}
	}
</style>
