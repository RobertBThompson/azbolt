<script>
	import { entityById } from '$lib/data/seed.js';
	import { campaignGate, campaignConditions, yourPeople } from '$lib/logic/gate.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';

	/** @type {{ cp: import('$lib/data/seed.js').Campaign, index: number }} */
	let { cp, index } = $props();
	let en = $derived(entityById(cp.entity));
	let key = $derived(String(index));
	let youJoined = $derived(app.joined[key] === true);
	let youPledged = $derived(app.pledged[key] === true);
	// The gate is computed from the bars — there is no override (live-site fix 4).
	// Your pledge counts toward the people bar; your join never opens the gate.
	let gate = $derived(campaignGate(cp, youPledged));
	let conds = $derived(campaignConditions(cp, youPledged, youJoined));
	let peopleCount = $derived(cp.joined + yourPeople(youPledged, youJoined));
	let evPct = $derived(Math.min(100, Math.round((cp.evidence / cp.evidenceBar) * 100)));
	let pplPct = $derived(Math.min(100, Math.round((peopleCount / cp.joinBar) * 100)));

	function join() {
		const on = app.toggleJoin(index);
		ui.toast(on ? "Joined — you're counted on the people bar" : "You've left this boycott");
	}

	function pledge() {
		const r = app.togglePledge(index);
		if (r === 'pledged') ui.toast('Pledge recorded — non-binding, not joining. It counts toward the people bar.');
		else if (r === 'withdrawn') ui.toast('Pledge withdrawn');
		else ui.toast("You can't withdraw this pledge: you joined through it, and withdrawing would close the gate.");
	}
</script>

{#if en}
	<article class="card">
		<span class="tag tag-company">{en.name}</span>
		<h3 style="margin:8px 0 6px;font-size:20px">{cp.title}</h3>
		<p style="margin:0;color:var(--ink-2);font-size:14px;line-height:1.6">{cp.ask}</p>
		<p style="margin:16px 0 0;font-size:13px;font-weight:700">Evidence bar — {cp.evidence} / {cp.evidenceBar} sources</p>
		<div class="meter"><i style="width:{evPct}%"></i></div>
		<p style="margin:12px 0 0;font-size:13px;font-weight:700">People bar — {peopleCount} / {cp.joinBar} people{youPledged && !youJoined ? ' (includes your pledge)' : ''}</p>
		<div class="meter gold"><i style="width:{pplPct}%"></i></div>
		{#if gate.open}
			<div class="gate-note gate-ok"><strong>Gate cleared.</strong> Evidence {cp.evidence} of {cp.evidenceBar} needed · {peopleCount} of {cp.joinBar} people. This boycott is open.</div>
		{:else}
			<div class="gate-note gate-block"><strong>Gate not cleared — joining is closed.</strong> Still missing: {conds.filter((c) => !c.met).map((c) => c.missing).join(' and ')}. When both bars fill, joining opens automatically. There is no override.</div>
		{/if}

		{#if !gate.open || (youPledged && !youJoined)}
		<div class="pledge-box">
			{#if !gate.open}
				<button type="button" class="btn btn-ghost" aria-pressed={youPledged} onclick={pledge}>{youPledged ? '✓ Pledged — tap to withdraw' : 'Pledge to support'}</button>
			{:else if youPledged && !youJoined}
				<p class="pledge-status">You pledged before the gate opened.</p>
			{/if}
			<p class="pledge-note"><strong>A pledge is non-binding and is not joining the boycott.</strong> It counts toward the people bar. You are only part of the boycott if you tap “Join this boycott” after the gate opens.</p>
		</div>
		{/if}

		<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
			{#if gate.open}
				<button type="button" class="btn {youJoined ? 'btn-ghost' : 'btn-gold'}" onclick={join}>{youJoined ? "✓ You're in — tap to leave" : 'Join this boycott'}</button>
			{:else}
				<button type="button" class="btn btn-ghost" disabled>Join this boycott — opens when the gate clears</button>
			{/if}
			<button type="button" class="evidence-btn" onclick={() => ui.openEvidence(cp.entity)}>Evidence · {cp.evidence}</button>
		</div>
	</article>
{/if}

<style>
	.pledge-box{margin-top:14px;padding:12px 14px;border:1.5px dashed var(--line-2);border-radius:12px}
	.pledge-note{margin:10px 0 0;font-size:12.5px;line-height:1.55;color:var(--ink-2)}
	.pledge-box > .pledge-note:first-child{margin-top:0}
	.pledge-status{margin:0;font-size:13px;font-weight:700}
</style>
