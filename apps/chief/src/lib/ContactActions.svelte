<script>
	/**
	 * Call, message and email buttons. Each is a real `tel:`, `sms:` or
	 * `mailto:` link, so a phone opens the Phone or Messages app and a
	 * desktop hands it to the default app. A button is shown only when
	 * that detail exists.
	 */
	import Icon from '$lib/kit/Icon.svelte';
	import { mailHref, smsHref, telHref } from '$lib/jot-picks.js';

	/**
	 * `emailLabel` names the email ("Work email" on the associate side).
	 * `show` lists which buttons a card always draws ('phone' is call and
	 * message): one with nothing behind it is drawn very faint and does
	 * nothing, so the card keeps its shape. Left out, only the buttons with
	 * something behind them are shown.
	 * @type {{ phone?: string, email?: string, name?: string, emailLabel?: string, show?: ('phone'|'email')[] }}
	 */
	let { phone = '', email = '', name = '', emailLabel = 'Email', show = [] } = $props();

	const tel = $derived(telHref(phone));
	const sms = $derived(smsHref(phone));
	const mail = $derived(mailHref(email));
	const has = $derived(Boolean(tel || sms || mail || show.length));
	const wantPhone = $derived(Boolean(tel) || show.includes('phone'));
	const wantMail = $derived(Boolean(mail) || show.includes('email'));
	const who = $derived(name ? ` ${name}` : '');
</script>

{#if has}
	<div class="acts">
		{#if wantPhone}
			{#if tel}
				<a class="act" href={tel} aria-label="Call{who}" title="Call">
					<Icon name="phone" size={16} />
				</a>
			{:else}
				<span class="act off" title="No phone number" aria-hidden="true"><Icon name="phone" size={16} /></span>
			{/if}
			{#if sms}
				<a class="act" href={sms} aria-label="Message{who}" title="Message">
					<Icon name="message" size={16} />
				</a>
			{:else}
				<span class="act off" title="No phone number" aria-hidden="true"><Icon name="message" size={16} /></span>
			{/if}
		{/if}
		{#if wantMail}
			{#if mail}
				<a class="act" href={mail} aria-label="{emailLabel}{who}" title={emailLabel}>
					<Icon name="mail" size={16} />
				</a>
			{:else}
				<span class="act off" title="No {emailLabel.toLowerCase()}" aria-hidden="true"><Icon name="mail" size={16} /></span>
			{/if}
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
		position: relative;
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
	/* Drawn at 36px, tapped at 48 (the --tap-min the design audit asks for). */
	.act::before {
		content: '';
		position: absolute;
		inset: -6px;
	}
	/* Nothing behind it: very faint, and not a button. */
	.act.off {
		opacity: 0.22;
		box-shadow: none;
	}
	.act.off::before {
		display: none;
	}
	.act:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
