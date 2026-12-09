/**
 * LIP app state — the mockup's `state` object as Svelte 5 runes.
 * Seeded from the mockup: no user, nothing saved, no verdicts, nothing
 * pledged or joined, quiz at question 1.
 *
 * user / saved / verdicts / pledged / joined persist in this browser only
 * (see storage/persisted.js). Quiz progress, filters, search and Debate
 * replies are in-memory, as in the mockup.
 */
import { ENTITIES, QC_ITEMS, CAMPAIGNS, QUESTIONS } from '$lib/data/seed.js';
import { scoreQuiz } from '$lib/logic/quiz.js';
import { toggleJoin, togglePledge } from '$lib/logic/gate.js';
import { sanitize, readRaw, writeRaw } from '$lib/storage/persisted.js';

const ctx = { entityIds: ENTITIES.map((e) => e.id), qcCount: QC_ITEMS.length, campaigns: CAMPAIGNS };

class LipState {
	/** @type {{ fiscal: number, social: number } | null} */
	user = $state(null);
	/** @type {Record<string, boolean>} */
	saved = $state({});
	/** @type {Record<string, string>} */
	verdicts = $state({});
	/** @type {Record<string, boolean>} */
	pledged = $state({});
	/** @type {Record<string, boolean>} */
	joined = $state({});
	quizStep = $state(0);
	/** @type {Array<number | undefined>} */
	quizAnswers = $state([]);
	homeFilter = $state('all');
	typeFilter = $state('all');
	search = $state('');
	/** @type {Record<string, string[]>} thread index → your replies */
	replies = $state({});
	hydrated = $state(false);

	/** Read persisted state. Called once, after the first paint has hydrated. */
	hydrate() {
		if (this.hydrated || typeof localStorage === 'undefined') return;
		const p = sanitize(readRaw(localStorage), ctx);
		this.user = p.user;
		this.saved = p.saved;
		this.verdicts = p.verdicts;
		this.pledged = p.pledged;
		this.joined = p.joined;
		this.hydrated = true;
	}

	persist() {
		if (typeof localStorage === 'undefined') return;
		writeRaw(localStorage, {
			user: this.user ? { ...this.user } : null,
			saved: { ...this.saved },
			verdicts: { ...this.verdicts },
			pledged: { ...this.pledged },
			joined: { ...this.joined }
		});
	}

	/** @param {string} id @returns {boolean} now saved */
	toggleSave(id) {
		const next = { ...this.saved };
		if (next[id]) delete next[id];
		else next[id] = true;
		this.saved = next;
		this.persist();
		return !!next[id];
	}

	/** @param {number} index @param {string} verdict */
	setVerdict(index, verdict) {
		this.verdicts = { ...this.verdicts, [String(index)]: verdict };
		this.persist();
	}

	/** Join or leave. Joining a closed gate does nothing. @param {number} index @returns {boolean} now joined */
	toggleJoin(index) {
		this.joined = toggleJoin(this.joined, index, CAMPAIGNS, this.pledged);
		this.persist();
		return !!this.joined[String(index)];
	}

	/**
	 * Pledge or withdraw. Never joins. @param {number} index
	 * @returns {'pledged' | 'withdrawn' | 'kept'}
	 */
	togglePledge(index) {
		const key = String(index);
		const was = this.pledged[key] === true;
		const next = togglePledge(this.pledged, index, CAMPAIGNS, this.joined);
		if (next === this.pledged) return 'kept';
		this.pledged = next;
		this.persist();
		return was ? 'withdrawn' : 'pledged';
	}

	/** @param {number} option */
	answer(option) {
		const a = this.quizAnswers.slice();
		a[this.quizStep] = option;
		this.quizAnswers = a;
	}

	back() {
		if (this.quizStep > 0) this.quizStep -= 1;
	}

	/** Advance, or finish on the last question. @returns {'next' | 'done' | 'blocked'} */
	next() {
		if (this.quizAnswers[this.quizStep] == null) return 'blocked';
		if (this.quizStep < QUESTIONS.length - 1) {
			this.quizStep += 1;
			return 'next';
		}
		const pos = scoreQuiz(QUESTIONS, this.quizAnswers);
		if (!pos) return 'blocked';
		this.user = pos;
		this.persist();
		return 'done';
	}

	retake() {
		this.user = null;
		this.quizStep = 0;
		this.quizAnswers = [];
		this.persist();
	}

	/** @param {number} thread @param {string} text */
	reply(thread, text) {
		const k = String(thread);
		this.replies = { ...this.replies, [k]: [...(this.replies[k] ?? []), text] };
	}
}

export const app = new LipState();
