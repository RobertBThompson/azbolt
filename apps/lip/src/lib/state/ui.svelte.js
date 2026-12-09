/** Transient UI: the in-place Evidence sheet and the toast. */

class UiState {
	/** @type {string | null} entity id whose evidence is open */
	evidenceId = $state(null);
	toastMsg = $state('');
	toastShow = $state(false);
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	#timer;
	/** @type {HTMLElement | null} */
	#opener = null;

	/** @param {string} id */
	openEvidence(id) {
		this.#opener = typeof document !== 'undefined' ? /** @type {HTMLElement | null} */ (document.activeElement) : null;
		this.evidenceId = id;
	}

	closeEvidence() {
		if (this.evidenceId == null) return;
		this.evidenceId = null;
		this.#opener?.focus?.();
		this.#opener = null;
	}

	/** @param {string} msg */
	toast(msg) {
		this.toastMsg = msg;
		this.toastShow = true;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => (this.toastShow = false), 2600);
	}
}

export const ui = new UiState();
