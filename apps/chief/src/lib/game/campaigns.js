/**
 * Kingdom Trail — campaigns: short, fixed runs with one mission (Seattle's
 * "One concrete campaign"). Unlike the trail, each turn's scenario is set,
 * so every player meets the same story; what differs is how they meet it.
 *
 * A turn can be a week or a month: `months` is how much time it closes on
 * the books. The campaign's own scenarios live in scenarios.js under
 * `needs: { campaign: true }`, so they never turn up on the trail.
 */

/**
 * @typedef {{ label: string, months: number, event: string, aim: string }} Turn
 * @typedef {{ id: string, name: string, meta: string, goal: string, turns: Turn[], build: () => any }} Campaign
 */

/** @type {Record<string, Campaign>} */
export const CAMPAIGNS = {
	dependable: {
		id: 'dependable',
		name: 'Build a dependable service',
		meta: 'Three months, week by week: a neighborhood repair service from skills and borrowed tools',
		goal: 'Deliver reliable neighborhood service for three months, keep a reserve, and strengthen the organization.',
		turns: [
			{ label: 'Week 1', months: 0.25, event: 'repair-service', aim: 'Find customers and get access to tools' },
			{ label: 'Week 2', months: 0.25, event: 'c-buy-lease', aim: 'Compare buying, leasing and handing work on' },
			{ label: 'Week 3', months: 0.25, event: 'c-first-job', aim: 'Deliver a first agreement; tell promised from received' },
			{ label: 'Week 4', months: 0.25, event: 'c-late', aim: 'Handle a late payment' },
			{ label: 'Month 2, first half', months: 0.5, event: 'c-breakdown', aim: 'Equipment fails' },
			{ label: 'Month 2, second half', months: 0.5, event: 'overlap', aim: 'A good organization in your lane' },
			{ label: 'Month 3', months: 1, event: 'c-partnership', aim: 'A partnership that grows both organizations, or a dependable small one' }
		],
		build: () => ({
			cash: 1500,
			inMonthly: 0,
			outMonthly: 120,
			assets: [
				{ id: 'skill', name: 'Repair skill', kind: 'skill', worth: 0, start: 0, org: 'me' },
				{ id: 'tools', name: 'Borrowed hand tools', kind: 'tools', worth: 0, start: 0, org: 'me' }
			],
			debts: [],
			orgs: [
				{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 },
				{ id: 'service', name: 'The service', role: 'Operating', manager: false, last: 0 }
			],
			coverage: 5
		})
	}
};

/** The reserve the campaign asks you to keep, in dollars. */
export const CAMPAIGN_RESERVE = 1000;
