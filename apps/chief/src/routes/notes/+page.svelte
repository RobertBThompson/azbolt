<script>
	/**
	 * Sphere — Notes.
	 *
	 * An outline, in the RemNote sense: one line per thought, nested by
	 * indent. Deliberately only the six operations that make an outliner
	 * an outliner — add, delete, move up, move down, indent, outdent —
	 * plus editing the text.
	 *
	 * Keyboard shortcuts are there for a desktop, but the controls are
	 * buttons because this is a phone app first and Tab is not reachable
	 * on a phone keyboard. The controls appear on the line you tapped, and
	 * go away when you add or delete a line, press Escape, or tap outside
	 * the outline, so the page stays a list of thoughts rather than a
	 * toolbar per row.
	 *
	 * A signed-in account's notes are kept on the server (wave 29) and on
	 * this device, and joined line by line when both changed (notes.js).
	 * The sample stays on this device.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { Icon, Note, SectionHead } from '$lib/kit';
	import { status } from '$lib/state.svelte.js';
	import { notesApi, pb } from '$lib/pb.js';
	import {
		SAMPLE,
		clearLegacy,
		isBlank,
		isSample,
		mergeNotes,
		readDevice,
		readLegacy,
		sameLines,
		syncNotes,
		writeDevice,
		writeLegacy
	} from '$lib/notes.js';
	import {
		addAfter,
		indent,
		moveDown,
		moveUp,
		node,
		outdent,
		remove,
		setText
	} from '$lib/outline.svelte.js';

	const LENSES = [
		{ label: 'Notes', href: '/notes', icon: 'notes' },
		// Documents is a prototype check, not offered on real records.
		...(status.source === 'live' ? [] : [{ label: 'Documents', href: '/documents', icon: 'doc' }])
	];

	const live = status.source === 'live';
	/** Whose notes these are; '' for the sample. */
	const account = live ? (pb.authStore.record?.id ?? '') : '';
	// Set when the first list came from notes this browser kept before they
	// had a database: they go up to the account, and only then is that copy let go.
	let fromLegacy = false;

	/** @type {{ id: string, text: string, depth: number }[]} */
	let list = $state(load());
	/** The line being edited: drawn highlighted. */
	let focusId = $state('');
	/** The line whose tool bar is open. Only one, and none after a line is added. */
	let toolsId = $state('');
	let saving = $state(
		/** @type {'idle'|'saving'|'saved'|'offline'|'unavailable'|'refused'} */ ('idle')
	);
	let problem = $state('');
	/** @type {Record<string, HTMLTextAreaElement>} */
	let els = {};
	/** True while the code, not a tap, is putting the cursor on a line. */
	let quiet = false;

	function load() {
		if (account) {
			const device = readDevice(account);
			if (device?.lines.length) return device.lines;
			// First time this account is open on this device: take along the
			// notes it kept here before they had a database, never the sample.
			const old = readLegacy();
			if (old.length && !isSample(old) && !isBlank(old)) {
				fromLegacy = true;
				return old;
			}
			return [node('', 0)];
		}
		const kept = readLegacy();
		return kept.length ? kept : SAMPLE.map(([text, depth]) => node(text, depth));
	}

	const ensureLine = (/** @type {typeof list} */ l) => (l.length ? l : [node('', 0)]);

	/* ── Keeping them ──────────────────────────────────────────────── */

	let flying = false;
	let again = false;
	/** @type {ReturnType<typeof setTimeout>|undefined} */
	let timer;

	function plan(ms = 700) {
		if (!account) return;
		clearTimeout(timer);
		timer = setTimeout(push, ms);
	}

	/** Sends what changed and takes in what changed elsewhere. One at a time. */
	async function push() {
		if (!account) return;
		clearTimeout(timer);
		if (flying) {
			again = true;
			return;
		}
		flying = true;
		saving = 'saving';
		try {
			do {
				again = false;
				const sent = $state.snapshot(list);
				const res = await syncNotes({ account, lines: sent, api: notesApi });
				saving = res.state;
				problem = res.state === 'refused' ? res.error : '';
				if (res.state !== 'saved') break;
				if (fromLegacy) {
					clearLegacy();
					fromLegacy = false;
				}
				// Whatever was typed while it was away is laid over what the server has now.
				const now = $state.snapshot(list);
				const merged = ensureLine(mergeNotes(sent, now, res.lines));
				if (!sameLines(merged, now)) list = merged;
			} while (again);
		} finally {
			flying = false;
		}
	}

	$effect(() => {
		const lines = $state.snapshot(list);
		if (account) {
			writeDevice(account, { lines });
			plan();
		} else {
			writeLegacy(lines);
		}
	});

	$effect(() => {
		if (!account) return;
		// Hidden: send what was typed. Shown again: take in what changed elsewhere.
		const leave = () => push();
		document.addEventListener('visibilitychange', leave);
		window.addEventListener('online', leave);
		window.addEventListener('pagehide', leave);
		return () => {
			document.removeEventListener('visibilitychange', leave);
			window.removeEventListener('online', leave);
			window.removeEventListener('pagehide', leave);
			// Leaving the page: what was typed in the last moment still goes up.
			push();
		};
	});

	/* ── Editing ───────────────────────────────────────────────────── */

	/**
	 * Puts the cursor on a line without opening its tool bar: this is
	 * how a line is reached after it is made, not a tap on it.
	 * @param {string} id
	 */
	async function focus(id) {
		focusId = id;
		toolsId = '';
		await Promise.resolve();
		quiet = true;
		els[id]?.focus();
		quiet = false;
	}

	/** Edit is over: no line highlighted, no tool bar. */
	function done() {
		toolsId = '';
		focusId = '';
	}

	/** @param {string} id */
	function add(id) {
		const r = addAfter(list, id);
		list = r.list;
		focus(r.id);
	}

	/** @param {string} id */
	function del(id) {
		const i = list.findIndex((n) => n.id === id);
		const next = list[i - 1]?.id ?? list[i + 1]?.id ?? '';
		list = remove(list, id);
		if (!list.length) list = [node('', 0)];
		focus(next || list[0].id);
	}

	/** @param {string} id */
	function reached(id) {
		focusId = id;
		if (!quiet) toolsId = id;
	}

	/** @param {KeyboardEvent} e @param {string} id */
	function keys(e, id) {
		if (e.key === 'Enter') {
			e.preventDefault();
			add(id);
		} else if (e.key === 'Tab') {
			e.preventDefault();
			list = e.shiftKey ? outdent(list, id) : indent(list, id);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			done();
			els[id]?.blur();
		} else if (e.key === 'Backspace' && !list.find((n) => n.id === id)?.text) {
			e.preventDefault();
			del(id);
		}
	}

	/** @param {Event & { currentTarget: HTMLTextAreaElement }} e */
	function typed(e) {
		const el = e.currentTarget;
		const v = oneLine(el.value);
		if (v !== el.value) el.value = v;
		list = setText(list, el.dataset.id ?? '', v);
	}

	/** @param {KeyboardEvent & { currentTarget: HTMLTextAreaElement }} e */
	function press(e) {
		keys(e, e.currentTarget.dataset.id ?? '');
	}

	/** A tap anywhere that is not a line or its tools ends the edit. @param {PointerEvent} e */
	function outside(e) {
		if (!toolsId && !focusId) return;
		if (e.target instanceof Element && e.target.closest('.outline')) return;
		done();
	}

	/**
	 * A line is one line of text however long: Enter makes a new one, and
	 * a paste with line breaks joins them.
	 * @param {string} s
	 */
	const oneLine = (s) => s.replace(/\s*[\r\n]+\s*/g, ' ');

	/**
	 * On a wide screen a long line wraps and the box grows to show all of
	 * it; on a phone it stays one swipeable line (the CSS decides, this
	 * only sizes the box when it wraps).
	 * @param {HTMLTextAreaElement} el
	 * @param {string} _text
	 */
	function fit(el, _text) {
		const size = () => {
			el.style.height = 'auto';
			if (matchMedia('(min-width: 768px)').matches) el.style.height = el.scrollHeight + 'px';
			else el.style.height = '';
		};
		size();
		addEventListener('resize', size);
		return {
			update: size,
			destroy: () => removeEventListener('resize', size)
		};
	}

	const say = $derived(
		!account
			? 'Sample notes stay on this device. Sign in to keep your notes in your account.'
			: saving === 'saved'
				? 'Saved to your account, so they follow you to your other devices.'
				: saving === 'offline'
					? 'Saved on this device. They go up when you are back online.'
					: saving === 'unavailable'
						? 'Kept on this device only: the database needs its latest update before notes can sync.'
						: saving === 'refused'
							? 'Kept on this device. Saving to your account failed' +
								(problem ? ': ' + problem : '.')
							: 'Saving…'
	);
</script>

<svelte:head><title>Notes · Chief</title></svelte:head>

<svelte:window onpointerdown={outside} />

<Screen>
	<LensSwitch label="Sphere view" items={LENSES} at="/notes" />

	<SectionHead label="Notes" t="cool" count={list.length} />
	<p class="local" aria-live="polite">{say}</p>

	<ol class="outline">
		{#each list as n (n.id)}
			<li
				style="--d:{n.depth}"
				class:on={focusId === n.id}
				class:top={n.depth === 0}
				class:second={n.depth === 1}
			>
				<span class="bullet" aria-hidden="true"></span>
				<textarea
					rows="1"
					bind:this={els[n.id]}
					use:fit={n.text}
					value={n.text}
					placeholder="Empty line"
					spellcheck="true"
					data-id={n.id}
					oninput={typed}
					onfocus={() => reached(n.id)}
					onkeydown={press}
					aria-label="Note, level {n.depth + 1}"
				></textarea>
			</li>
			{#if toolsId === n.id}
				<li class="tools" style="--d:{n.depth}">
					<!-- Named, not just arrows: a phone has no Tab key (audit M12). -->
					<button type="button" class="word" onclick={() => (list = outdent(list, n.id))}
						>⇤ Out</button
					>
					<button type="button" class="word" onclick={() => (list = indent(list, n.id))}
						>In ⇥</button
					>
					<button type="button" onclick={() => (list = moveUp(list, n.id))} aria-label="Move up">
						↑
					</button>
					<button
						type="button"
						onclick={() => (list = moveDown(list, n.id))}
						aria-label="Move down"
					>
						↓
					</button>
					<button type="button" onclick={() => add(n.id)} aria-label="Add line">+</button>
					<button type="button" class="del" onclick={() => del(n.id)} aria-label="Delete line">
						×
					</button>
				</li>
			{/if}
		{/each}
	</ol>

	<button class="append" type="button" onclick={() => add(list[list.length - 1]?.id ?? '')}>
		<Icon name="notes" size={16} /> Add a line
	</button>

	<Note>
		Tap a line for its tools; they close when you add a line or tap away. On a keyboard, Enter adds
		a line, Tab indents, Shift-Tab outdents and Escape closes the tools. Deleting a line keeps
		whatever was filed under it, one level up.
	</Note>
</Screen>

<style>
	.outline {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		overflow: hidden;
		background: var(--line-3);
		box-shadow: var(--glass-shadow);
	}
	li {
		display: flex;
		align-items: center;
		gap: 10px;
		background: var(--card);
		/* Indent is drawn, not stored as padding on the text, so the
		   bullet column stays aligned with its own level. */
		padding-left: calc(16px + var(--d) * 20px);
	}
	li.on {
		background: var(--tone-cool-tint);
	}
	.bullet {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--ink-4);
		flex: none;
	}
	li.on .bullet {
		background: var(--tone-cool);
	}
	/* The outline reads by weight: the first level bold, the second
	   semibold, the rest regular. */
	textarea {
		flex: 1;
		min-width: 0;
		box-sizing: border-box;
		min-height: 48px;
		border: 0;
		background: transparent;
		margin: 0;
		padding: 13px 13px 13px 0;
		font-family: inherit;
		font-size: 16.5px;
		line-height: 22px;
		font-weight: 400;
		color: var(--ink);
		resize: none;
		/* A phone keeps one line that swipes sideways, as an input did. */
		white-space: pre;
		overflow-x: auto;
		overflow-y: hidden;
		scrollbar-width: none;
	}
	textarea::-webkit-scrollbar {
		display: none;
	}
	.top textarea {
		font-weight: 700;
	}
	.second textarea {
		font-weight: 600;
	}
	/* A wide screen has room to show the whole line: it wraps and the box
	   grows with it (fit() sets the height). */
	@media (min-width: 768px) {
		textarea {
			white-space: pre-wrap;
			overflow-wrap: anywhere;
			overflow-x: hidden;
		}
		li {
			align-items: flex-start;
		}
		.bullet {
			margin-top: 20px;
		}
	}
	textarea:focus {
		outline: none;
	}
	textarea::placeholder {
		color: var(--ink-4);
		font-weight: 400;
	}
	.tools {
		flex-wrap: wrap;
		align-items: center;
		gap: 7px;
		padding: 6px 11px 9px calc(16px + var(--d) * 20px);
		background: var(--tone-cool-tint);
	}
	.tools button {
		min-width: 44px;
		min-height: 44px;
		border: 1px solid var(--line-2);
		border-radius: var(--r-xs);
		background: linear-gradient(180deg, #ffffff 0%, #f6f3fd 100%);
		font-family: var(--font-label);
		font-size: 17px;
		font-weight: 700;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 2px 6px -2px rgba(60, 44, 140, 0.3);
	}
	.tools .word {
		padding: 0 10px;
		font-size: 15px;
	}
	.local {
		margin: -4px 2px 0;
		font-size: 13.5px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.tools .del {
		margin-left: auto;
		color: var(--tone-alert);
		border-color: var(--tone-alert-tint);
	}
	.append {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		min-height: var(--tap-min);
		border: 1.5px dashed rgba(255, 255, 255, 0.75);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.16);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 600;
		color: var(--on-field);
		cursor: pointer;
	}
</style>
