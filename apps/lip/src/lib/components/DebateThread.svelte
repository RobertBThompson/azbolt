<script>
	import { entityById } from '$lib/data/seed.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';

	/** @type {{ thread: import('$lib/data/seed.js').Thread, index: number }} */
	let { thread, index } = $props();
	let en = $derived(entityById(thread.entity));
	let draft = $state('');
	let mine = $derived(app.replies[String(index)] ?? []);

	/** @param {SubmitEvent} e */
	function post(e) {
		e.preventDefault();
		const text = draft.trim();
		if (!text) return;
		app.reply(index, text);
		draft = '';
		ui.toast('Reply posted to this thread');
	}
</script>

{#if en}
	<article class="card" style="margin-top:14px">
		<span class="tag tag-{en.type.toLowerCase()}">{en.name}</span>
		<h3 style="margin:8px 0 4px;font-size:19px">{thread.title}</h3>
		<div class="sub" style="color:var(--muted);font-size:12.5px;font-weight:600">{thread.meta}</div>
		<div class="gate-note gate-ok"><strong>Pinned by reviewers:</strong> {thread.pinned}</div>
		<div>
			{#each thread.comments as cm (cm[0] + cm[2])}
				<div class="comment">
					<div class="avatar" style="background:{en.color}" aria-hidden="true">{cm[0][0]}</div>
					<div><strong style="font-size:14px">{cm[0]}</strong> <span style="color:var(--muted);font-size:12px;font-weight:600">{cm[1]}</span><p>{cm[2]}</p></div>
				</div>
			{/each}
		</div>
		<div>
			{#each mine as text, i (i)}
				<div class="comment">
					<div class="avatar" style="background:var(--gold)" aria-hidden="true">R</div>
					<div><strong style="font-size:14px">You</strong> <span style="color:var(--muted);font-size:12px;font-weight:600">Just now</span><p>{text}</p></div>
				</div>
			{/each}
		</div>
		<form class="composer" onsubmit={post}>
			<input type="text" placeholder="Add an evidence-based reply…" aria-label="Add a reply" bind:value={draft} />
			<button class="btn btn-teal btn-sm" type="submit">Post</button>
		</form>
	</article>
{/if}
