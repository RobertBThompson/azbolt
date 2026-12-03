<script>
	/**
	 * Call, message and email buttons. Each is a real `tel:`, `sms:` or
	 * `mailto:` link, so a phone opens the Phone or Messages app and a
	 * desktop hands it to the default app. A button is shown only when
	 * that detail exists.
	 */
	import Icon from '$lib/kit/Icon.svelte';
	import { mailHref, smsHref, telHref } from '$lib/jot-picks.js';

	/** @type {{ phone?: string, email?: string, name?: string }} */
	let { phone = '', email = '', name = '' } = $props();

	const tel = $derived(telHref(phone));
	const sms = $derived(smsHref(phone));
	const mail = $derived(mailHref(email));
	const has = $derived(Boolean(tel || sms || mail));
	const who = $derived(name ? ` ${name}` : '');
</script>

{#if has}
	<div class="acts">
		{#if tel}
			<a class="act" href={tel} aria-label="Call{who}" title="Call">
				<Icon name="phone" size={16} />
			</a>
		{/if}
		{#if sms}
			<a class="act" href={sms} aria-label="Message{who}" title="Message">
				<Icon name="message" size={16} />
			</a>
		{/if}
		{#if mail}
			<a class="act" href={mail} aria-label="Email{who}" title="Email">
				<Icon name="mail" size={16} />
			</a>
		{/if}
	</div>
{/if}

<style>
	.acts {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.act {
		width: 36px;
		height: 36px;
		border-radius: 999px;
		display: grid;
		place-items: center;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		color: var(--tone-cool);
		text-decoration: none;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.act:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
