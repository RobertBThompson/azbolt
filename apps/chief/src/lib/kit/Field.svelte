<script>
	/**
	 * @type {{
	 *   label: string,
	 *   placeholder?: string,
	 *   value?: string,
	 *   type?: 'text'|'email'|'password'|'tel'|'url'|'date'|'money'|'percent',
	 *   autocomplete?: AutoFill|null,
	 *   required?: boolean,
	 *   disabled?: boolean,
	 *   lines?: number,
	 *   hint?: string
	 * }}
	 */
	let {
		label,
		placeholder = '',
		value = $bindable(''),
		type = 'text',
		autocomplete = null,
		required = false,
		disabled = false,
		lines = 1,
		hint = ''
	} = $props();
	import { formatMoneyInput } from '../input.js';

	function blurMoney() {
		value = formatMoneyInput(value);
	}

	function blurPercent() {
		const s = String(value ?? '')
			.trim()
			.replace(/%/g, '')
			.replace(/,/g, '');
		if (s && Number.isFinite(Number(s))) value = String(Number(s));
	}
</script>

<label class="fld">
	<span class="eyebrow">{label}</span>
	<!--
		`type` cannot be bound dynamically alongside bind:value in Svelte,
		so each input type the app actually uses gets its own branch rather
		than a spread that silently degrades to text.
	-->
	{#if lines > 1}
		<textarea rows={lines} {placeholder} {required} {disabled} bind:value></textarea>
	{:else if type === 'password'}
		<input
			type="password"
			{placeholder}
			{required}
			{disabled}
			autocomplete={autocomplete ?? 'current-password'}
			bind:value
		/>
	{:else if type === 'email'}
		<input
			type="email"
			{placeholder}
			{required}
			{disabled}
			autocomplete={autocomplete ?? 'email'}
			autocapitalize="none"
			spellcheck="false"
			bind:value
		/>
	{:else if type === 'date'}
		<input type="date" {required} {disabled} bind:value />
	{:else if type === 'url'}
		<input
			type="url"
			inputmode="url"
			{placeholder}
			{required}
			{disabled}
			autocapitalize="none"
			spellcheck="false"
			bind:value
		/>
	{:else if type === 'money'}
		<span class="affix">
			<span class="pre" aria-hidden="true">$</span>
			<input
				type="text"
				inputmode="decimal"
				placeholder={placeholder || '0'}
				{required}
				{disabled}
				{autocomplete}
				bind:value
				onblur={blurMoney}
			/>
		</span>
	{:else if type === 'percent'}
		<span class="affix">
			<input
				type="text"
				inputmode="decimal"
				placeholder={placeholder || '0'}
				{required}
				{disabled}
				{autocomplete}
				bind:value
				onblur={blurPercent}
			/>
			<span class="suf" aria-hidden="true">%</span>
		</span>
	{:else}
		<input {type} {placeholder} {required} {disabled} {autocomplete} bind:value />
	{/if}
	{#if hint}<span class="hint">{hint}</span>{/if}
</label>

<style>
	.fld {
		display: block;
	}
	.eyebrow {
		display: block;
		margin-bottom: 6px;
		/* Most forms sit straight on the field, so the label defaults to
		   white; a card that holds a Field sets --label-ink to an ink
		   value and inheritance carries it down. */
		color: var(--label-ink, var(--on-field-2));
	}
	input,
	textarea {
		width: 100%;
		border: 1.5px solid var(--input-line);
		border-radius: var(--r-sm);
		background: var(--input-bg);
		box-shadow: var(--input-shade);
		font-family: inherit;
		/* 16px and up: below that a phone zooms the page on focus. */
		font-size: 16.5px;
		color: var(--ink);
	}
	input {
		min-height: 50px;
		padding: 10px 16px;
	}
	textarea {
		padding: 12px 16px;
		line-height: 1.5;
		resize: vertical;
	}
	input:focus-visible,
	textarea:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	input::placeholder,
	textarea::placeholder {
		color: var(--ink-4);
	}
	input:disabled,
	textarea:disabled {
		opacity: 0.55;
	}
	.affix {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 50px;
		padding: 0 16px;
		border: 1.5px solid var(--input-line);
		border-radius: var(--r-sm);
		background: var(--input-bg);
		box-shadow: var(--input-shade);
	}
	.affix input {
		border: 0;
		border-radius: 0;
		background: transparent;
		box-shadow: none;
		padding: 10px 0;
		min-height: 48px;
	}
	.affix input:focus-visible {
		outline: none;
	}
	.affix:focus-within {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.pre,
	.suf {
		flex: none;
		font-size: 16.5px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.hint {
		display: block;
		margin-top: 6px;
		font-size: 13.5px;
		line-height: 1.4;
		color: var(--label-ink, var(--on-field-3));
	}
</style>
