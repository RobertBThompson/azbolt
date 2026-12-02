<script>
	/**
	 * Action — Rules: the musts and must-nots, next to endeavors and tasks.
	 *
	 * UX Level 1 (Robert, "UX Levels", 2 Dec): "Make the Rule on the
	 * Action page, next to Endeavors and Tasks — not on Home. A short
	 * must-do or must-not-do. No organization, Sphere, endeavor, or task is
	 * required. Forgetting is the risk this level is meant to catch." So
	 * the main action is a box to write one, and Enter writes it, as on
	 * Throw it. It is ringed at the head of the list.
	 *
	 * The list follows the sphere in focus through the organizations each
	 * rule is tied to. A rule tied to nobody yet is shown whatever the
	 * focus, so one just written is never out of view. Rules needing the
	 * Chief come first, in red: a watch date gone by unchecked, or missed
	 * last time.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { Alert, Banner, Blank, Btn, FocusNote, Note, Row, SourceNote } from '$lib/kit';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { ACTION_LENSES } from '$lib/work.js';
	import { needsAction, ruleLine, ruleSpheres, rulesInOrder } from '$lib/rules.js';
	import { inFocus, outOfView } from '$lib/spheres.svelte.js';
	import { createRule } from '$lib/pb.js';
	import { work, kept, load } from '$lib/work.svelte.js';

	/** The rule just written, ringed. */
	const added = $derived(page.url.searchParams.get('added') ?? '');

	/** @param {import('$lib/rules.js').Rule} r */
	const spheresOfRule = (r) => ruleSpheres(r, work.orgs);
	const loose = $derived(work.rules.filter((r) => !r.organizations.length));
	const tied = $derived(work.rules.filter((r) => r.organizations.length));
	const seen = $derived([
		...loose.map((item) => ({ item, quiet: false })),
		...inFocus(tied, spheresOfRule)
	]);
	const quietIds = $derived(new Set(seen.filter((x) => x.quiet).map((x) => x.item.id)));
	const list = $derived(rulesInOrder(seen.map((x) => x.item)));

	let text = $state('');
	let busy = $state(false);
	let fault = $state('');

	async function write() {
		if (!text.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createRule(text);
			text = '';
			await load();
			await goto(`/work/rules?added=${made.id}`, {
				replaceState: true,
				noScroll: true,
				keepFocus: true
			});
		} catch (/** @type {any} */ err) {
			fault =
				err?.status === 404
					? 'This server has no rules yet. Restart PocketBase after the pull so the latest change applies.'
					: err?.message || 'The server did not answer.';
		}
		busy = false;
	}

	/** Enter writes it; Shift+Enter starts a new line. @param {KeyboardEvent} e */
	function onKey(e) {
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
		e.preventDefault();
		write();
	}
</script>

<svelte:head><title>Rules · Chief</title></svelte:head>

<Screen>
	<LensSwitch label="Action view" items={ACTION_LENSES} at="/work/rules" />

	{#if kept()}
		<form
			class="write"
			onsubmit={(e) => {
				e.preventDefault();
				write();
			}}
		>
			<label class="eyebrow" for="rule-text">Write a rule</label>
			<textarea
				id="rule-text"
				rows="2"
				bind:value={text}
				onkeydown={onKey}
				enterkeyhint="done"
				maxlength="500"
				placeholder="A must or a must-not: “Thou shalt not forget to pay your taxes”"
			></textarea>
			{#if fault}<Alert title="Not written" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Writing…' : 'Write it'}
				disabled={!text.trim() || busy}
			/>
		</form>
	{:else}
		<Banner
			t="cool"
			title="Sign in to write your own rules"
			meta="These two are samples. Yours are kept under your own account."
		/>
	{/if}

	<FocusNote what="rules here" quiet={quietIds.size} hidden={outOfView(tied, spheresOfRule)} />
	{#each list as r (r.id)}
		<Row
			t={needsAction(r) ? 'alert' : 'cool'}
			href="/work/rules/{r.id}"
			title={r.text}
			meta={ruleLine(r, work.tasks, work.orgs)}
			trailing="›"
			quiet={quietIds.has(r.id)}
			marked={r.id === added}
		/>
	{:else}
		{#if work.source !== 'error'}
			<Blank>
				No rules yet. Write the ones you cannot afford to forget: taxes, safety, a contract, a
				boundary.
			</Blank>
		{/if}
	{/each}
	{#if list.length}
		<Note>
			Open a rule to say who it affects, add an endeavor to follow it through, and a date to watch.
		</Note>
	{/if}
	<SourceNote source={work.source} error={work.error} onretry={load} />
</Screen>

<style>
	.write {
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
	.write .eyebrow {
		margin: 2px 2px 0;
		color: var(--on-field-2);
	}
	textarea {
		width: 100%;
		box-sizing: border-box;
		min-height: 64px;
		padding: 12px 14px;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: #ffffff;
		font-family: var(--font-display);
		font-size: 17px;
		line-height: 1.35;
		color: var(--ink);
		resize: vertical;
	}
	textarea:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
