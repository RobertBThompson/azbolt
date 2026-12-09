<script>
	import { page } from '$app/state';

	const items = [
		{ href: '/', ic: '⌂', label: 'Home' },
		{ href: '/explore', ic: '◎', label: 'Explore' },
		{ href: '/debate', ic: '◐', label: 'Debate' },
		{ href: '/qc', ic: '✓', label: 'QC' },
		{ href: '/act', ic: '✦', label: 'Act' },
		{ href: '/me', ic: '○', label: 'Me' }
	];

	/** As in the mockup, only the six main views light a tab. @param {string} href */
	const current = (href) => page.url.pathname === href;
</script>

<nav class="bottomnav" aria-label="Main">
	<div class="bottomnav-in">
		{#each items as it (it.href)}
			<a href={it.href} aria-current={current(it.href) ? 'page' : undefined}><span class="ic" aria-hidden="true">{it.ic}</span>{it.label}</a>
		{/each}
	</div>
</nav>
