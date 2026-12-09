<script>
	import { QUESTIONS } from '$lib/data/seed.js';
	import { leanWord, signed } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';

	let q = $derived(QUESTIONS[app.quizStep]);
	let picked = $derived(app.quizAnswers[app.quizStep]);
	let last = $derived(app.quizStep === QUESTIONS.length - 1);

	function next() {
		if (app.next() === 'done') ui.toast("You're on the map — check the compass on Home");
	}
</script>

<div class="quiz-card" id="quizCard">
	{#if app.user}
		<p class="eyebrow" style="color:var(--teal-bright)">Your result</p>
		<h2 class="serif" style="margin:0 0 8px;font-size:28px">You lean {leanWord(app.user.fiscal)} on fiscal, {leanWord(app.user.social)} on social.</h2>
		<p style="color:var(--ink-2);line-height:1.65;font-size:15px">Fiscal {signed(app.user.fiscal)} · Social {signed(app.user.social)} — plotted from your six answers and nothing else. Your dot is now on the compass, and QC will assign you checks that lean against you.</p>
		<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
			<a class="btn btn-teal" href="/">See yourself on the map</a>
			<button type="button" class="btn btn-ghost" onclick={() => app.retake()}>Retake the quiz</button>
		</div>
	{:else}
		<div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;color:var(--muted)">
			<span>QUESTION {app.quizStep + 1} OF {QUESTIONS.length}</span><span>FISCAL + SOCIAL</span>
		</div>
		<div class="progress"><i style="width:{(app.quizStep / QUESTIONS.length) * 100}%"></i></div>
		<p class="quiz-q" id="quizQ">{q.q}</p>
		<div role="radiogroup" aria-labelledby="quizQ">
			{#each q.opts as o, i (o[0])}
				<button type="button" class="opt" role="radio" aria-checked={picked === i} onclick={() => app.answer(i)}>{o[0]}</button>
			{/each}
		</div>
		<div class="quiz-nav">
			{#if app.quizStep > 0}<button type="button" class="btn btn-ghost" onclick={() => app.back()}>← Back</button>{/if}
			<span class="spacer"></span>
			<button type="button" class="btn btn-teal" disabled={picked == null} onclick={next}>{last ? 'See my position' : 'Continue'}</button>
		</div>
		<p style="color:var(--muted);font-size:12.5px;margin:14px 0 0">Continue stays disabled until you pick an answer.</p>
	{/if}
</div>
