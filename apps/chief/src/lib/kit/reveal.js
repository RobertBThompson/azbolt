/**
 * Bring a record into view when the screen opens on it: the one just
 * added, back on the list it was added to (screen rule: adding returns
 * you to where you add it from, with the new record in view).
 *
 * @param {HTMLElement} node
 * @param {boolean} on
 */
export function reveal(node, on) {
	if (on) requestAnimationFrame(() => node.scrollIntoView({ block: 'center' }));
}
