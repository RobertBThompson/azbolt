<script>
	import { ENTITIES, entityById } from '$lib/data/seed.js';
	import { homeFeed } from '$lib/logic/feed.js';
	import { leanWord, signed } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';
	import Compass from '$lib/components/Compass.svelte';
	import EntityCard from '$lib/components/EntityCard.svelte';

	const filters = [
		{ id: 'all', label: 'My LIP' },
		{ id: 'trending', label: 'Trending' },
		{ id: 'Company', label: 'Companies' },
		{ id: 'pressure', label: 'Boycott Pressure' }
	];

	let feed = $derived(homeFeed(ENTITIES, app.homeFilter));
	const nb = entityById('northbay');
</script>

<svelte:head><title>LIP — Lean In Public</title></svelte:head>

<section class="view active" id="view-home" aria-label="Home">
	<div class="hero">
		<p class="eyebrow">Your position</p>
		{#if app.user}
			<h1>You lean {leanWord(app.user.fiscal)} fiscal · {leanWord(app.user.social)} social.</h1>
			<p class="lede">Fiscal {signed(app.user.fiscal)} · Social {signed(app.user.social)}, from your six answers. Your gold dot is on the compass below — only you see it.</p>
			<a class="btn btn-gold" href="/quiz">Retake the quiz</a>
		{:else}
			<h1>You're not on the map yet.</h1>
			<p class="lede">LIP won't guess where you stand. Answer six short questions and your dot appears on the compass — until then, the map shows only the companies, candidates, bills, and ideas we've measured.</p>
			<a class="btn btn-gold" href="/quiz">Find your position — 6 questions</a>
		{/if}
		<div class="hero-meta">
			<span>2 axes · Fiscal &amp; Social</span><span>Every score backed by evidence</span><span>Checked by people who disagree</span>
		</div>
	</div>

	<div class="steps" aria-label="How LIP works">
		<div class="step"><b class="num">1</b><h3>Measure</h3><p>We place companies, candidates, bills, and ideas on two axes using public evidence — votes, filings, statements, and records.</p><a class="btn btn-ghost btn-sm" href="/explore" style="margin-top:12px">Browse the map</a></div>
		<div class="step"><b class="num">2</b><h3>Verify</h3><p>Reviewers who lean the other way check every placement. A score only stands when both sides can follow the evidence.</p><a class="btn btn-ghost btn-sm" href="/qc" style="margin-top:12px">Open the QC queue</a></div>
		<div class="step"><b class="num">3</b><h3>Act</h3><p>When evidence clears the bar and enough people join, a boycott opens. No shortcuts, no bypass — the gate is the point.</p><a class="btn btn-ghost btn-sm" href="/act" style="margin-top:12px">See open actions</a></div>
	</div>

	<div class="chips" role="group" aria-label="Home feed filter">
		{#each filters as f (f.id)}
			<button class="chip chip-teal" type="button" aria-pressed={app.homeFilter === f.id} onclick={() => (app.homeFilter = f.id)}>{f.label}</button>
		{/each}
	</div>

	<div class="section-head"><h2>Where they lean</h2><span class="live">{app.user ? 'YOUR GOLD DOT IS SHOWN' : 'YOU APPEAR AFTER THE QUIZ'}</span></div>
	<div class="compass-card">
		<div class="compass-head">
			<h3>The compass</h3>
			<p>Left–right is fiscal (taxes, spending, regulation). Top–bottom is social (top = Social Left, bottom = Social Right). Tap any dot or label to open that profile. Labels sit on white pills so they stay readable on the dark map.</p>
		</div>
		<Compass />
	</div>

	{#if nb?.pressure}
		<div class="section-head"><h2>What's speaking now</h2><span class="live">● LIVE</span></div>
		<a class="pressure" href="/entity/{nb.id}">
			<div class="txt"><h3>{nb.name} — two active pressures</h3><p>Pressure from Left {nb.pressure.left} · Pressure from Right {nb.pressure.right} · Evidence · {nb.evidence} sources, all open on the profile</p></div>
			<span class="open">OPEN →</span>
		</a>
	{/if}

	<div class="section-head"><h2>Measured this week</h2><a href="/explore">See all →</a></div>
	<div class="grid cols2">
		{#each feed as en (en.id)}
			<EntityCard {en} />
		{:else}
			<div class="empty">Nothing in this feed yet.</div>
		{/each}
	</div>
</section>
