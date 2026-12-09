<script>
	import { entityById } from '$lib/data/seed.js';
	import { campaignGate, campaignConditions } from '$lib/logic/gate.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';

	/** @type {{ cp: import('$lib/data/seed.js').Campaign, index: number }} */
	let { cp, index } = $props();
	let en = $derived(entityById(cp.entity));
	let youJoined = $derived(!!app.joined[String(index)]);
	// The gate is computed from the bars — there is no override (live-site fix 4).
	let gate = $derived(campaignGate(cp));
	let conds = $derived(campaignConditions(cp, youJoined));
	let joinedCount = $derived(cp.joined + (youJoined ? 1 : 0));
	let evPct = $derived(Math.min(100, Math.round((cp.evidence / cp.evidenceBar) * 100)));
	let pplPct = $derived(Math.min(100, Math.round((joinedCount / cp.joinBar) * 100)));

	function join() {
		const on = app.toggleJoin(index);
		ui.toast(on ? "Joined — you're counted on the people bar" : "You've left this boycott");
	}
</script>

{#if en}
	<article class="card">
		<span class="tag tag-company">{en.name}</span>
		<h3 style="margin:8px 0 6px;font-size:20px">{cp.title}</h3>
		<p style="margin:0;color:var(--ink-2);font-size:14px;line-height:1.6">{cp.ask}</p>
		<p style="margin:16px 0 0;font-size:13px;font-weight:700">Evidence bar — {cp.evidence} / {cp.evidenceBar} sources</p>
		<div class="meter"><i style="width:{evPct}%"></i></div>
		<p style="margin:12px 0 0;font-size:13px;font-weight:700">People bar — {joinedCount} / {cp.joinBar} joined</p>
		<div class="meter gold"><i style="width:{pplPct}%"></i></div>
		{#if gate.open}
			<div class="gate-note gate-ok"><strong>Gate cleared.</strong> Evidence {cp.evidence} of {cp.evidenceBar} needed · {joinedCount} of {cp.joinBar} people. This boycott is open.</div>
		{:else}
			<div class="gate-note gate-block"><strong>Gate not cleared — joining is closed.</strong> Still missing: {conds.filter((c) => !c.met).map((c) => c.missing).join(' and ')}. When both bars fill, joining opens automatically. There is no override.</div>
		{/if}
		<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
			{#if gate.open}
				<button type="button" class="btn {youJoined ? 'btn-ghost' : 'btn-gold'}" onclick={join}>{youJoined ? "✓ You're in — tap to leave" : 'Join this boycott'}</button>
			{:else}
				<button type="button" class="btn btn-ghost" disabled>Joining opens when the gate clears</button>
			{/if}
			<button type="button" class="evidence-btn" onclick={() => ui.openEvidence(cp.entity)}>Evidence · {cp.evidence}</button>
		</div>
	</article>
{/if}
