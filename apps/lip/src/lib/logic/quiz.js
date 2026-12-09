/**
 * The 6-question position quiz (mockup version, which supersedes the old
 * instrument.js v1.4). Your position comes from your answers alone.
 */

/** Scale factor the mockup applies to the mean option score. */
export const QUIZ_SCALE = 22;

/**
 * @param {{ opts: Array<[string, number, number]> }[]} questions
 * @param {Array<number | null | undefined>} answers  Option index per question.
 */
export function isComplete(questions, answers) {
	return questions.every((q, i) => {
		const a = answers[i];
		return Number.isInteger(a) && /** @type {number} */ (a) >= 0 && /** @type {number} */ (a) < q.opts.length;
	});
}

/**
 * Position from answers: mean fiscal and social points × 22, rounded.
 * Returns null unless every question has a valid answer — no partial or
 * assumed placement.
 * @param {{ opts: Array<[string, number, number]> }[]} questions
 * @param {Array<number | null | undefined>} answers
 * @returns {{ fiscal: number, social: number } | null}
 */
export function scoreQuiz(questions, answers) {
	if (!questions.length || !isComplete(questions, answers)) return null;
	let f = 0;
	let s = 0;
	questions.forEach((q, i) => {
		const o = q.opts[/** @type {number} */ (answers[i])];
		f += o[1];
		s += o[2];
	});
	return {
		fiscal: Math.round((f / questions.length) * QUIZ_SCALE),
		social: Math.round((s / questions.length) * QUIZ_SCALE)
	};
}
