import { describe, expect, it } from 'vitest';
import {
	MONEY_CATEGORY,
	accountFlow,
	cadenceDays,
	isMoneyAsset,
	isMoneyCategory,
	isPaymentTied,
	kindLabel,
	moneyFreshness,
	monthlyAmount,
	paymentKindOf,
	tiedNetByOrg
} from './money.js';

describe('Money category', () => {
	it('treats Money and the older cash/savings slugs as the same category', () => {
		expect(MONEY_CATEGORY).toBe('money');
		expect(isMoneyCategory('money')).toBe(true);
		expect(isMoneyCategory('cash-account')).toBe(true);
		expect(isMoneyCategory('savings-account')).toBe(true);
		expect(isMoneyCategory('vehicle')).toBe(false);
		expect(isMoneyCategory('')).toBe(false);
		expect(isMoneyAsset({ category: 'cash-account' })).toBe(true);
		expect(isMoneyAsset({ category: 'vehicle' })).toBe(false);
		expect(isMoneyAsset(null)).toBe(false);
	});

	it('names a money kind', () => {
		expect(kindLabel('crypto_wallet')).toBe('Crypto wallet');
		expect(kindLabel('bank')).toBe('Bank');
		expect(kindLabel('')).toBe('');
	});
});

describe('balance freshness', () => {
	it('asks for a balance when none is recorded', () => {
		expect(moneyFreshness({ value: null, reviewCadence: 'weekly' })).toEqual({
			days: null,
			due: true,
			line: 'Needs a balance'
		});
	});

	it('is due when the balance is as old as the cadence, or older', () => {
		expect(cadenceDays('daily')).toBe(1);
		expect(cadenceDays('weekly')).toBe(7);
		expect(cadenceDays('monthly')).toBe(30);
		expect(cadenceDays('')).toBeNull();

		expect(moneyFreshness({ value: 100, valuedDaysAgo: 0, reviewCadence: 'weekly' }).line).toBe(
			'Balance updated today'
		);
		expect(moneyFreshness({ value: 100, valuedDaysAgo: 6, reviewCadence: 'weekly' })).toMatchObject({
			due: false,
			line: 'Balance is 6 days old'
		});
		expect(moneyFreshness({ value: 100, valuedDaysAgo: 7, reviewCadence: 'weekly' })).toMatchObject({
			due: true,
			line: 'Due for update · balance is 7 days old'
		});
		expect(moneyFreshness({ value: 100, valuedDaysAgo: 1, reviewCadence: 'daily' }).due).toBe(true);
		// No cadence: the age is shown, but it is never due.
		expect(moneyFreshness({ value: 100, valuedDaysAgo: 40 })).toEqual({
			days: 40,
			due: false,
			line: 'Balance is 40 days old'
		});
	});
});

describe('tied payments', () => {
	it('needs an asset or a liability on older rows without a kind', () => {
		expect(isPaymentTied({})).toBe(false);
		expect(isPaymentTied({ asset: 'family-car' })).toBe(true);
		expect(isPaymentTied({ liability: 'house-note' })).toBe(true);
		expect(isPaymentTied({ asset: '', liability: '' })).toBe(false);
	});

	it('accepts a complete payment of each kind', () => {
		expect(isPaymentTied({ paymentKind: 'loan', liability: 'car-loan', fromAccount: 'capital-one-5246' })).toBe(true);
		expect(isPaymentTied({ paymentKind: 'loan', fromAccount: 'capital-one-5246' })).toBe(false);
		expect(isPaymentTied({ paymentKind: 'bill', payeeOrg: 'city-power', fromAccount: 'capital-one-5246' })).toBe(true);
		expect(isPaymentTied({ paymentKind: 'insurance', asset: 'car-insurance', fromAccount: 'a' })).toBe(true);
		expect(isPaymentTied({ paymentKind: 'upkeep', asset: 'family-car', fromAccount: 'a' })).toBe(true);
		expect(isPaymentTied({ paymentKind: 'income', toAccount: 'capital-one-5246', org: 'westfield-schools' })).toBe(
			true
		);
		expect(isPaymentTied({ paymentKind: 'income', org: 'westfield-schools' })).toBe(false);
	});

	it('reads the kind from either field name, and infers income and loans', () => {
		expect(paymentKindOf({ payment_kind: 'bill' })).toBe('bill');
		expect(paymentKindOf({ inward: true })).toBe('income');
		expect(paymentKindOf({ type: 'Cash In' })).toBe('income');
		expect(paymentKindOf({ liability: 'car-loan' })).toBe('loan');
	});

	it('turns a schedule into a monthly figure, and ignores a one-off', () => {
		expect(monthlyAmount(425, 'Monthly')).toBe(425);
		expect(monthlyAmount(1450, 'Quarterly')).toBe(1450 / 3);
		expect(monthlyAmount(1200, 'Yearly')).toBe(100);
		expect(monthlyAmount(425, 'Once')).toBe(0);
		expect(monthlyAmount(900, 'Monthly', 3)).toBe(300);
		expect(monthlyAmount(0, 'Monthly')).toBe(0);
	});
});

describe('account flow and runway net', () => {
	const book = {
		recurring: [
			{
				label: 'Car payment',
				org: 'tn',
				paymentKind: 'loan',
				liability: 'car-loan',
				fromAccount: 'capital-one-5246',
				amount: 425,
				frequency: 'Monthly'
			},
			{
				label: 'Power bill',
				org: 'tn',
				paymentKind: 'bill',
				payeeOrg: 'city-power',
				fromAccount: 'capital-one-5246',
				asset: 'family-home',
				amount: 268,
				frequency: 'Monthly'
			},
			{
				label: 'Car insurance',
				org: 'tn',
				paymentKind: 'insurance',
				asset: 'car-insurance',
				coveredAsset: 'family-car',
				fromAccount: 'capital-one-5246',
				amount: 310,
				frequency: 'Monthly'
			},
			{
				label: 'Paycheck',
				org: 'tn',
				paymentKind: 'income',
				payeeOrg: 'westfield-schools',
				toAccount: 'capital-one-5246',
				amount: 4200,
				frequency: 'Monthly',
				inward: true,
				type: 'Cash In'
			}
		],
		liabilities: {
			'car-loan': { borrower: 'tn', payment: 425, frequency: 'Monthly' },
			'house-note': { borrower: 'tn', payment: 2216, frequency: 'Monthly' }
		}
	};

	it('groups payments from an account and nets income against them', () => {
		const flow = accountFlow('capital-one-5246', book);
		expect(flow.out.loan).toBe(425);
		expect(flow.out.bill).toBe(268);
		expect(flow.out.insurance).toBe(310);
		expect(flow.out.upkeep).toBe(0);
		expect(flow.out.total).toBe(425 + 268 + 310);
		expect(flow.incoming).toBe(4200);
		expect(flow.net).toBe(4200 - (425 + 268 + 310));
		expect(accountFlow('household-savings', book).net).toBe(0);
	});

	it('does not count a liability schedule twice when a loan payment already covers it', () => {
		const net = tiedNetByOrg(book);
		// Car loan is covered by the cash payment; the house note is not.
		expect(net.get('tn')).toBe(425 + 268 + 310 - 4200 + 2216);
	});
});
