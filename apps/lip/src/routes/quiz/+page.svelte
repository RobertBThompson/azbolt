<script>
	import Quiz from '$lib/components/Quiz.svelte';
</script>

<svelte:head><title>LIP — Find your position</title></svelte:head>

<section class="view active" id="view-quiz" aria-label="Find your position">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">Find your position</h1>
	<p style="color:var(--ink-2);margin:0 0 18px;font-size:15px;line-height:1.6;max-width:640px">Six questions, two axes. There are no right answers — pick what you actually think, and LIP places you from your answers alone.</p>
	<Quiz />
</section>
