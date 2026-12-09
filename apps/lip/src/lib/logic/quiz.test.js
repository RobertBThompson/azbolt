import { describe, it, expect } from 'vitest';
import { QUESTIONS } from '../data/seed.js';
import { scoreQuiz, isComplete } from './quiz.js';

describe('scoreQuiz', () => {
	it('returns null until every question is answered', () => {
		expect(scoreQuiz(QUESTIONS, [])).toBeNull();
		expect(scoreQuiz(QUESTIONS, [0, 0, 0, 0, 0])).toBeNull();
		expect(scoreQuiz(QUESTIONS, [0, 0, 0, 0, 0, null])).toBeNull();
		expect(scoreQuiz(QUESTIONS, [0, 0, 0, 0, 0, 9])).toBeNull();
	});
	it('matches the mockup arithmetic', () => {
		// All "Strongly agree": fiscal -2+2+0-2+0+2 = 0; social -1+0+2+0-2+1 = 0
		expect(scoreQuiz(QUESTIONS, [0, 0, 0, 0, 0, 0])).toEqual({ fiscal: 0, social: 0 });
		// The most fiscally-left answers: -2,-2,0,-2,0,-2 = -8 → -8/6*22 = -29.33 → -29
		const left = scoreQuiz(QUESTIONS, [0, 3, 1, 0, 0, 3]);
		expect(left?.fiscal).toBe(-29);
		// social: -1 + 0 + 1 + 0 - 2 - 1 = -3 → -11
		expect(left?.social).toBe(-11);
	});
	it('is driven by answers alone (deterministic)', () => {
		const a = [1, 2, 3, 0, 1, 2];
		expect(scoreQuiz(QUESTIONS, a)).toEqual(scoreQuiz(QUESTIONS, [...a]));
	});
	it('has six questions with four options each', () => {
		expect(QUESTIONS).toHaveLength(6);
		for (const q of QUESTIONS) expect(q.opts).toHaveLength(4);
		expect(isComplete(QUESTIONS, [0, 1, 2, 3, 0, 1])).toBe(true);
	});
});
