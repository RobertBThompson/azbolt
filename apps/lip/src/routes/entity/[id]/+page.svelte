<script>
	import { ui } from '$lib/state/ui.svelte.js';
	import { signed, leanWord } from '$lib/logic/lean.js';
	import ScoreRow from '$lib/components/ScoreRow.svelte';
	import TypeTag from '$lib/components/TypeTag.svelte';
	import Accordion from '$lib/components/Accordion.svelte';

	let { data } = $props();
	let en = $derived(data.en);
</script>

<svelte:head><title>LIP — {en.name}</title></svelte:head>

<section class="view active" id="view-entity" aria-label="Profile">
	<a class="back-btn" href="/explore">← Back to Explore</a>
	{#key en.id}
		<div class="detail-hero">
			<TypeTag type={en.type} coverage={en.coverage} />
			<h1>{en.name}</h1>
			<div class="sub" style="color:var(--muted);font-weight:600">{en.sub} · Updated {en.updated}</div>
			<p style="color:var(--ink-2);line-height:1.65;font-size:15px;max-width:680px">{en.summary}</p>
			<div class="scores" style="max-width:560px">
				<ScoreRow label="Fiscal" value={en.fiscal} range={en.fiscalRange} />
				<ScoreRow label="Social" value={en.social} range={en.socialRange} />
			</div>
			<div class="card-foot">
				<button type="button" class="evidence-btn" onclick={() => ui.openEvidence(en.id)}>Evidence · {en.evidence} sources — read them here</button>
				<span class="conf">Confidence <b>{en.confidence}%</b> · checked by reviewers from both leans</span>
			</div>
		</div>

		<div class="section-head"><h2 style="font-size:21px">Issue-by-issue breakdown</h2></div>
		<p style="color:var(--muted);font-size:13.5px;margin:-6px 0 12px">Every row opens. This is where the headline score comes from.</p>
		<div class="breakdown">
			{#each en.issues as it, i (it.name)}
				<Accordion cls="issue-row" open={i === 0}>
					{#snippet head()}<strong>{it.name}</strong><span class="lean" style="color:{it.lean < 0 ? 'var(--teal-bright)' : 'var(--orange)'}">{signed(it.lean)} · {leanWord(it.lean)}</span>{/snippet}
					{it.note}
				</Accordion>
			{/each}
		</div>

		{#if en.pressure}
			<!-- Two directions, two meters: pressure is never netted into one number. -->
			<div class="card" style="margin-top:14px">
				<h3 style="margin:0 0 6px">Boycott pressure right now</h3>
				<p style="margin:0 0 4px;font-size:13.5px;color:var(--ink-2)">From the Left</p>
				<div class="meter" role="img" aria-label="Pressure from the left {en.pressure.left} of 100"><i style="width:{en.pressure.left}%"></i></div>
				<p style="margin:10px 0 4px;font-size:13.5px;color:var(--ink-2)">From the Right</p>
				<div class="meter gold" role="img" aria-label="Pressure from the right {en.pressure.right} of 100"><i style="width:{en.pressure.right}%"></i></div>
				<a class="btn btn-teal btn-sm" href="/act" style="margin-top:14px">See the Act gate for this campaign</a>
			</div>
		{/if}

		<div class="card" style="margin-top:14px">
			<h3 style="margin:0 0 6px">Challenge this placement</h3>
			<p style="margin:0;color:var(--ink-2);font-size:14px;line-height:1.6">Think a score is wrong? The argument belongs in Debate, tied to evidence — start there and QC reviewers will pick it up.</p>
			<a class="btn btn-ghost btn-sm" href="/debate" style="margin-top:12px">Go to Debate</a>
		</div>
	{/key}
</section>
