<script>
	/**
	 * Throw it: get a thought out of your head at once (spec §04). The one
	 * composer, used inline on a wide Home and in the sheet the round
	 * button opens on a phone.
	 *
	 * Plain words are all it asks for: no form, no choice, no preview of
	 * what it might mean. It grows to four lines, then scrolls. Enter
	 * throws, Shift+Enter starts a new line, and a confirming Enter in an
	 * input method never throws. The text is cleared only once the jot is
	 * saved; if saving fails the words stay and say why. The draft is kept
	 * on the device as you type, so leaving Home or a restart does not lose
	 * it. "Captured." is said once, quietly, and the box is ready for the
	 * next thought at once.
	 *
	 * KEY (key.js) is how a throw says what it is: "A.a Lawn mower 300
	 * T..o Thompson LLC" is a new asset held by Thompson LLC. The KEY
	 * button opens the codes to tap in at the cursor, and under the box a
	 * line says in plain words how KEY reads what is typed. Plain words are
	 * still fine: Update it asks what they are. One new task, person or
	 * organization and nothing else ("A.t Call the bank") is made at once,
	 * with an Undo; everything else waits in Update it for one tap.
	 *
	 * With no connection the throw is saved on this device and synced
	 * later (outbox.js); it says so, so nothing seems lost.
	 */
	import Icon from '$lib/kit/Icon.svelte';
	import { claimJot, finishJot, releaseJot, reopenJot, throwJot } from '$lib/live.js';
	import { removeMade, runThrow } from '$lib/key-run.js';
	import { pb } from '$lib/pb.js';
	import { status, work } from '$lib/state.svelte.js';
	import { homeUi, keepDraft, loadDraft } from '$lib/home-ui.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { KEY_INSERTS, intentOf, parseKey, readThrow, runsByItself, typeLabel } from '$lib/key.js';
	import { onMount, tick } from 'svelte';

	/** @type {{ compact?: boolean, autofocus?: boolean, onthrown?: (id: string) => void }} */
	let { compact = false, autofocus = false, onthrown } = $props();

	/** @type {HTMLTextAreaElement|undefined} */
	let box = $state();
	let busy = $state(false);
	let failed = $state('');
	const can = $derived(homeUi.draft.trim().length > 0 && !busy);

	onMount(() => {
		const old = loadDraft(status.source === 'live' ? String(pb.authStore.record?.id ?? '') : '');
		grow();
		if (autofocus) box?.focus();
		// A draft left three days is thrown for you, once, so it waits in
		// Update it instead of in the box.
		if (old) {
			throwJot(old.text).then((id) => {
				if (id) say(`A draft from ${new Date(old.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} was moved to Update it.`, { ms: 5000 });
				else keepDraft(old.text);
			});
		}
	});

	/** Up to four lines, then it scrolls inside. */
	function grow() {
		if (!box) return;
		box.style.height = 'auto';
		const line = parseFloat(getComputedStyle(box).lineHeight) || 24;
		const pad = parseFloat(getComputedStyle(box).paddingTop) + parseFloat(getComputedStyle(box).paddingBottom);
		box.style.height = `${Math.min(box.scrollHeight, line * 4 + pad)}px`;
	}

	async function go() {
		if (!can) return;
		busy = true;
		failed = '';
		const id = await throwJot(homeUi.draft);
		busy = false;
		if (!id) {
			failed = status.error || 'Could not save it. Your words are still here.';
			return;
		}
		const words = homeUi.draft;
		keepDraft('');
		await tick();
		grow();
		box?.focus();
		onthrown?.(id);
		if (work.jots[id]?.pending) {
			say('Saved on this device. It syncs when you are back online.', { ms: 4000 });
			return;
		}
		if (!runsByItself(words)) {
			say('Captured.');
			return;
		}
		// One new task, person or organization and nothing else: made now,
		// after the throw is safely saved (spec §6.1). If it cannot be, the
		// throw waits in Update it with the reason.
		const r = readThrow(words, {});
		const made = (await claimJot(id)) ? await runThrow(r.draft) : null;
		if (!made) {
			const why = status.error;
			await releaseJot(id);
			say(`Captured. In Update it: ${why || 'it could not be made yet'}`, { ms: 5000 });
			return;
		}
		await finishJot(id, /** @type {any} */ (made));
		const word = made.type === 'organization' ? 'organization' : made.type;
		say(`Added ${word}: ${r.draft.name}`, {
			undo: async () => {
				await removeMade(made);
				await reopenJot(id);
			}
		});
	}

	/* ── KEY ── */
	let keyOpen = $state(false);
	/** How KEY reads the words, in plain words; empty for a plain thought. */
	const reading = $derived.by(() => {
		const p = parseKey(homeUi.draft);
		if (!p.isKey) return '';
		const { make, links, extra } = intentOf(p);
		const named = (/** @type {import('$lib/key.js').KeyPart} */ x) =>
			`${typeLabel(x.type).toLowerCase()} “${x.name || '…'}”${x.value !== null ? ` worth ${x.value.toLocaleString()}` : ''}`;
		const bits = [];
		if (make) bits.push(`New ${named(make)}`);
		if (links.length) bits.push(`with ${links.map(named).join(', ')}`);
		if (extra.length) bits.push(`also new: ${extra.map(named).join(', ')}`);
		if (runsByItself(homeUi.draft)) bits.push('made when you throw it');
		else if (make || links.length) bits.push('finish in Update it');
		return bits.join(' · ');
	});
	/**
	 * Puts a code in at the cursor, spaced so it reads as a code.
	 * @param {string} code
	 */
	async function insert(code) {
		const text = homeUi.draft;
		const at = box?.selectionStart ?? text.length;
		const to = box?.selectionEnd ?? at;
		const before = text.slice(0, at);
		const after = text.slice(to);
		let piece = code.trim();
		if (before && !/\s$/.test(before)) piece = ` ${piece}`;
		piece = `${piece} `;
		const joined = before + piece + after.replace(/^\s+/, '');
		keepDraft(joined);
		await tick();
		const caret = (before + piece).length;
		box?.focus();
		box?.setSelectionRange(caret, caret);
		grow();
	}

	/** @param {KeyboardEvent} e */
	function onKey(e) {
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
		e.preventDefault();
		go();
	}
</script>

<div class="throw" class:compact>
	<textarea
		bind:this={box}
		rows="1"
		value={homeUi.draft}
		oninput={(e) => {
			keepDraft(e.currentTarget.value);
			grow();
		}}
		onkeydown={onKey}
		aria-label="Throw it: type a thought"
		placeholder="Throw a thought…"
		maxlength="4000"
	></textarea>
	<button class="go" type="button" disabled={!can} onclick={go} aria-label="Throw it" title="Throw it (Enter)">
		<Icon name="throw" size={18} />
	</button>
</div>
{#if failed}<p class="failed" role="alert">{failed} <button type="button" onclick={go}>Try again</button></p>{/if}
<div class="keyline">
	<button type="button" class="keybtn" aria-expanded={keyOpen} aria-controls="key-help" onclick={() => (keyOpen = !keyOpen)}>
		KEY <span aria-hidden="true">{keyOpen ? '▴' : '▾'}</span>
	</button>
	<p class="reads" aria-live="polite">
		{#if reading}{reading}{:else}Plain words are fine. KEY says what it is.{/if}
	</p>
</div>
{#if keyOpen}
	<div class="keyhelp" id="key-help">
		<div class="kgroup">
			<span class="kl">New</span>
			{#each KEY_INSERTS.add as k (k.text)}
				<button type="button" onclick={() => insert(k.text)}><code>{k.text.trim()}</code>{k.label}</button>
			{/each}
		</div>
		<div class="kgroup">
			<span class="kl">With</span>
			{#each KEY_INSERTS.with as k (k.text)}
				<button type="button" onclick={() => insert(k.text)}><code>{k.text.trim()}</code>{k.label}</button>
			{/each}
		</div>
		<p class="kex"><code>A.a Lawn mower 300 T..o Thompson LLC</code> is a new asset worth 300, held by Thompson LLC. One dot: new. Two dots: already in Chief.</p>
	</div>
{/if}

<style>
	.throw {
		display: flex;
		align-items: flex-end;
		gap: 6px;
		padding: 4px 4px 4px 2px;
		border: 1.5px solid #d9d3ee;
		border-radius: 14px;
		background: #ffffff;
	}
	.throw:focus-within {
		border-color: var(--tone-cool);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--tone-cool) 18%, transparent);
	}
	textarea {
		flex: 1;
		min-width: 0;
		display: block;
		border: 0;
		background: transparent;
		padding: 8px 10px;
		font-family: inherit;
		font-size: 16.5px;
		line-height: 1.45;
		color: var(--ink);
		resize: none;
		overflow-y: auto;
	}
	textarea:focus,
	textarea:focus-visible {
		outline: none;
		box-shadow: none;
	}
	textarea::placeholder {
		color: #8a83a3;
	}
	.go {
		flex: none;
		width: 40px;
		height: 40px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 11px;
		background: linear-gradient(135deg, #4b8dd3 0%, #2f6aa8 55%, #204d7b 100%);
		color: #ffffff;
		cursor: pointer;
	}
	.go:disabled {
		background: #eeebf7;
		color: #9a93b5;
		cursor: default;
	}
	.go:focus-visible,
	.keybtn:focus-visible,
	.keyhelp button:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	.failed {
		margin: 6px 0 0;
		padding: 6px 10px;
		border-radius: 10px;
		background: var(--tone-alert-tint);
		color: var(--tone-alert-ink);
		font-size: 13.5px;
		font-weight: 600;
	}
	.failed button {
		margin-left: 6px;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 800;
		color: inherit;
		text-decoration: underline;
		cursor: pointer;
	}
	.keyline {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 5px;
	}
	.keybtn {
		flex: none;
		min-height: 28px;
		padding: 0 8px;
		border: 1px solid #d9d3ee;
		border-radius: 8px;
		background: #ffffff;
		font: inherit;
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.06em;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.keybtn[aria-expanded='true'] {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.reads {
		margin: 0;
		min-width: 0;
		font-size: 13px;
		line-height: 1.35;
		color: var(--ink-3);
	}
	.keyhelp {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: 6px;
		padding: 8px 10px;
		border-radius: 10px;
		background: #f5f3fb;
	}
	.kgroup {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}
	.kl {
		width: 3.2em;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.keyhelp button {
		min-height: 30px;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0 8px;
		border: 1px solid #e0daf2;
		border-radius: 8px;
		background: #ffffff;
		font: inherit;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
	}
	code {
		font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--tone-cool);
	}
	.kex {
		margin: 2px 0 0;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--ink-3);
	}
</style>
