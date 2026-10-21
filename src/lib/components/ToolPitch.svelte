<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ToolPitch } from '$lib/tools/pitch';
	import Arrow from '$lib/components/Arrow.svelte';

	/**
	 * The case under a tool's form, for whoever arrived cold. See `ToolPitch` for
	 * why it exists, what order it keeps and what it is not allowed to contain.
	 *
	 * The example is a snippet and not data because every tool's result has its
	 * own shape; the caption above it is data, so no page can show an example
	 * without saying whose material it is.
	 *
	 * It ends by sending the reader back to the form above instead of drawing a
	 * second one: a tool's form carries the tool's state (a download in progress,
	 * a result), and two copies of it would be two states to keep in step.
	 */
	let {
		pitch,
		example,
		onagain
	}: { pitch: ToolPitch; example: Snippet; onagain: () => void } = $props();
</script>

<!-- Hairline rows under a 3px rule, the site's unit of content: no cards, and
     no 01/02/03 — these sections are not a sequence. -->
<div class="tool-pitch">
	<section class="section">
		<h2 class="section-title">{pitch.example.title}</h2>
		<p class="section-intro">{pitch.example.caption}</p>
		<div class="box mt-6">{@render example()}</div>
		<ul class="contents-list">
			{#each pitch.contents as item (item)}
				<li class="body-text text-soft">{item}</li>
			{/each}
		</ul>
	</section>

	<section class="section">
		<h2 class="section-title">Cómo decide</h2>
		<ul class="contents-list">
			{#each pitch.method as item (item)}
				<li class="body-text text-soft">{item}</li>
			{/each}
		</ul>
	</section>

	<section class="section">
		<h2 class="section-title">Para qué no sirve</h2>
		<ul class="contents-list">
			{#each pitch.notFor as item (item)}
				<li class="body-text text-soft">{item}</li>
			{/each}
		</ul>
	</section>

	<section class="section">
		<h2 class="section-title">Lo que te estarás preguntando</h2>
		<dl class="contents-list">
			{#each pitch.faq as item (item.q)}
				<div>
					<dt class="body-text font-bold">{item.q}</dt>
					<dd class="body-text text-soft mt-1">{item.a}</dd>
				</div>
			{/each}
		</dl>
	</section>

	{#if pitch.issue}
		<section class="section">
			<h2 class="section-title">Cómo la hice</h2>
			<p class="body-text mt-3">
				<a class="link" href={pitch.issue.href}>{pitch.issue.title} <Arrow class="inline w-4" /></a>
			</p>
		</section>
	{/if}

	<div class="section">
		<!-- The drawn arrow turned up, not the `↑` glyph: the subset has no arrows
		     and the glyph arrives in a fallback face (see `Arrow.svelte`). -->
		<button type="button" class="btn btn-primary btn-lg" onclick={onagain}>
			{pitch.again}
			<Arrow class="w-4 -rotate-90" />
		</button>
	</div>
</div>
