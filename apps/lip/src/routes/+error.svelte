<script>
	import { page } from '$app/state';
</script>

<svelte:head><title>LIP — {page.status === 404 ? 'Not found' : 'Something went wrong'}</title></svelte:head>

<section class="view active" aria-label="Error">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">{page.status === 404 ? "That page isn't on the map." : 'Something went wrong.'}</h1>
	<p style="color:var(--ink-2);margin:0 0 18px;font-size:15px;line-height:1.6;max-width:640px">
		{page.status === 404 ? 'It may have moved, or it was never measured.' : (page.error?.message ?? '')} Nothing here is a dead end:
	</p>
	<div style="display:flex;gap:10px;flex-wrap:wrap">
		<a class="btn btn-teal" href="/">Back to the map</a>
		<a class="btn btn-ghost" href="/explore">Explore everything measured</a>
	</div>
</section>
