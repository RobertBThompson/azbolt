/**
 * Money is three lenses on one door: the accounts, the payments tied to
 * an asset or a liability, and what is owed. They are links, like every
 * other lens switch in the app, so each has an address and the back
 * button means what it says.
 */
export const MONEY_LENSES = [
	{ label: 'Accounts', href: '/records/money', icon: 'cash' },
	{ label: 'Payments', href: '/records/money/payments', icon: 'cash' },
	{ label: 'Liabilities', href: '/records/money/liabilities', icon: 'owed' }
];
