<script>
	import { QC_ITEMS, CAMPAIGNS, entityById } from '$lib/data/seed.js';
	import { signed, leanWord } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';

	let saved = $derived(Object.keys(app.saved).map(entityById).filter((e) => e != null));
	let verdicts = $derived(Object.entries(app.verdicts).filter(([k]) => QC_ITEMS[Number(k)]));
	let joined = $derived(Object.keys(app.joined).filter((k) => app.joined[k] && CAMPAIGNS[Number(k)]));
	// A pledge you have since acted on by joining is listed as the join.
	let pledged = $derived(Object.keys(app.pledged).filter((k) => app.pledged[k] && CAMPAIGNS[Number(k)] && !app.joined[k]));
</script>

<svelte:head><title>LIP — Me</title></svelte:head>

<section class="view active" id="view-me" aria-label="Me">
	<h1 class="serif" style="font-size:32px;margin:4px 0 18px">Me</h1>
	<div class="card me-head">
		<div class="avatar" style="background:var(--teal-2)" aria-hidden="true">R</div>
		<div>
			<h3 style="font-size:20px">Robert</h3>
			<div class="sub">
				{#if app.user}Your position: Fiscal {signed(app.user.fiscal)} · Social {signed(app.user.social)} — {leanWord(app.user.fiscal)} / {leanWord(app.user.social)}.{:else}Position: not measured yet — take the 6-question quiz to place yourself.{/if}
			</div>
		</div>
		<a class="btn btn-teal btn-sm" href="/quiz" style="margin-left:auto">{app.user ? 'Retake quiz' : 'Take the quiz'}</a>
	</div>

	<div class="section-head"><h2 style="font-size:21px">Saved</h2></div>
	<div class="card">
		{#each saved as en (en.id)}
			<div class="list-row">
				<span><strong>{en.name}</strong><br /><span style="color:var(--muted);font-size:12.5px">{en.sub}</span></span>
				<span class="r">Fiscal {signed(en.fiscal)} · Social {signed(en.social)}<br /><a class="evidence-btn" href="/entity/{en.id}" style="margin-top:6px">Open →</a></span>
			</div>
		{:else}
			<p style="margin:0;color:var(--muted);font-size:14px;line-height:1.6">Nothing saved yet. Tap the ☆ on any company, candidate, bill, or idea and it will be waiting for you here.</p>
		{/each}
	</div>

	<div class="section-head"><h2 style="font-size:21px">Your verification work</h2></div>
	<div class="card">
		{#if verdicts.length}
			{#each verdicts as [k, v] (k)}
				<div class="list-row"><span>{QC_ITEMS[Number(k)].claim}</span><span class="r">Your verdict: {v}</span></div>
			{/each}
		{:else}
			<p style="margin:0;color:var(--muted);font-size:14px;line-height:1.6">No verdicts yet. Open the QC queue and check a placement — your verdicts will be listed here.</p>
		{/if}
	</div>

	<div class="section-head"><h2 style="font-size:21px">Your pledges and actions</h2></div>
	<div class="card">
		{#if pledged.length || joined.length}
			{#each pledged as k (k)}
				<div class="list-row stack"><span><strong>Pledged:</strong> {CAMPAIGNS[Number(k)].title}<br /><span class="sub-note">Pledge — non-binding, not joined</span></span></div>
			{/each}
			{#each joined as k (k)}
				<div class="list-row stack"><span><strong>Joined:</strong> {CAMPAIGNS[Number(k)].title}<br /><span class="sub-note">Act · joined the boycott</span></span></div>
			{/each}
		{:else}
			<p style="margin:0;color:var(--muted);font-size:14px;line-height:1.6">No pledges or boycotts yet. On the <a href="/act">Act page</a> you can pledge support before a gate opens; a pledge is non-binding and is not joining.</p>
		{/if}
	</div>

	<div class="section-head"><h2 style="font-size:21px">Preferences</h2></div>
	<div class="card">
		<div class="list-row"><span>Weekly digest of new placements</span><span class="r">On</span></div>
		<div class="list-row"><span>Notify me when a saved company moves</span><span class="r">On · moves of 10+ points</span></div>
		<div class="list-row"><span>Show my dot to other LIP users</span><span class="r">Off — only you see it</span></div>
		<div class="list-row"><span>Part of</span><span class="r"><a href="https://tn12.org" target="_blank" rel="noopener">Thompson Naef · tn12.org ↗</a></span></div>
	</div>
</section>

<style>
	.list-row.stack span .sub-note{color:var(--muted);font-size:12.5px;font-weight:600}
</style>
