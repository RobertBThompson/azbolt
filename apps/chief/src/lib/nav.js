/**
 * Where a form should send the Chief after it is saved, and the words
 * for a "Back to…" link. `next` is a same-origin path only: anything
 * else is ignored, so a crafted address cannot send someone away.
 */

import { assetOf, categoryName } from './assets.js';

/**
 * @param {URL|{ searchParams: URLSearchParams }} url
 * @param {string} fallback
 */
export function returnTo(url, fallback) {
	const next = url?.searchParams?.get('next') ?? '';
	if (next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) return next;
	return fallback;
}

/**
 * Add a `next` return path to a form href, keeping any query already on it.
 * @param {string} href
 * @param {string|null|undefined} next
 */
export function withNext(href, next) {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return href;
	const join = href.includes('?') ? '&' : '?';
	return `${href}${join}next=${encodeURIComponent(next)}`;
}

/**
 * A visible "Back to …" label for a parent href.
 * @param {string|null|undefined} href
 * @param {string} [fallback]
 */
export function crumbLabel(href, fallback = 'Back') {
	if (!href) return fallback;
	const path = href.split('?')[0];
	const asset = /^\/records\/assets\/([^/]+)$/.exec(path);
	if (asset && !['new', 'in', 'categories'].includes(asset[1])) {
		const a = assetOf(asset[1]);
		return a?.name ? `Back to ${a.name}` : 'Back to the asset';
	}
	const cat = /^\/records\/assets\/in\/([^/]+)/.exec(path);
	if (cat) return cat[1] === 'all' ? 'Back to Assets' : `Back to ${categoryName(cat[1])}`;
	if (path.startsWith('/records/assets')) return 'Back to Assets';
	const account = /^\/records\/money\/accounts\/([^/]+)$/.exec(path);
	if (account && account[1] !== 'new') {
		const a = assetOf(account[1]);
		return a?.name ? `Back to ${a.name}` : 'Back to the account';
	}
	const loan = /^\/records\/money\/liabilities\/([^/]+)$/.exec(path);
	if (loan && loan[1] !== 'new') return 'Back to the liability';
	if (path.startsWith('/records/money/liabilities')) return 'Back to Liabilities';
	if (path.startsWith('/records/money/payments')) return 'Back to Payments';
	if (path.startsWith('/records/money')) return 'Back to Money';
	if (path.startsWith('/records/ownership')) return 'Back to Ownership';
	if (path.startsWith('/work/tasks')) return 'Back to the task';
	if (path.startsWith('/work/endeavors')) return 'Back to the endeavor';
	if (path.startsWith('/work/rules')) return 'Back to Rules';
	if (path.startsWith('/work/calendar')) return 'Back to the calendar';
	if (path.startsWith('/work')) return 'Back to Work';
	if (path.startsWith('/people')) return 'Back to People';
	if (path.startsWith('/organizations')) return 'Back to Organizations';
	if (path === '/records') return 'Back to Records';
	return fallback;
}
