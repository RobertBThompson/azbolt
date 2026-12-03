import { describe, expect, it } from 'vitest';
import {
	LAST_MONEY_MESSAGE,
	MAIN_MONEY_NAME,
	buildEndeavorName,
	displaySphereName,
	isLastMoneyAccount,
	isHeldMoneyAsset,
	wouldLeaveNoMoney
} from './foundations.js';

describe('displaySphereName / buildEndeavorName', () => {
	it('title-cases an all-caps starter sphere', () => {
		expect(displaySphereName('FAMILY')).toBe('Family');
		expect(buildEndeavorName('FAMILY')).toBe('Build Family');
	});
	it('keeps a name the Chief already wrote in mixed case', () => {
		expect(buildEndeavorName('Australian Rugby')).toBe('Build Australian Rugby');
	});
});

/** @type {any} */
const book = {
	assets: {
		main: { name: 'Main account', category: 'money', stage: 'now' },
		spare: { name: 'Spare', category: 'money', stage: 'now' },
		house: { name: 'House', category: 'real-estate', stage: 'now' },
		old: { name: 'Old wallet', category: 'money', stage: 'done' }
	}
};

describe('last Money account', () => {
	it('names the starter account and the refusal message', () => {
		expect(MAIN_MONEY_NAME).toBe('Main account');
		expect(LAST_MONEY_MESSAGE).toBe('You need to keep at least one Money account.');
	});
	it('treats a Done Money asset as no longer held', () => {
		expect(isHeldMoneyAsset(book.assets.old)).toBe(false);
		expect(isHeldMoneyAsset(book.assets.main)).toBe(true);
	});
	it('is not the last while another held Money account remains', () => {
		expect(isLastMoneyAccount('main', book)).toBe(false);
		expect(wouldLeaveNoMoney({ id: 'main', deleting: true }, book)).toBe(false);
	});
	it('refuses to delete or finish the last held Money account', () => {
		/** @type {any} */
		const only = { assets: { main: book.assets.main, house: book.assets.house } };
		expect(isLastMoneyAccount('main', only)).toBe(true);
		expect(wouldLeaveNoMoney({ id: 'main', deleting: true }, only)).toBe(true);
		expect(wouldLeaveNoMoney({ id: 'main', stage: 'done' }, only)).toBe(true);
		expect(wouldLeaveNoMoney({ id: 'main', stage: 'soon' }, only)).toBe(false);
		expect(wouldLeaveNoMoney({ id: 'house', deleting: true }, only)).toBe(false);
	});
});
