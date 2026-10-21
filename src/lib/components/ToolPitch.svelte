<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { PitchRow, ToolPitch } from '$lib/tools/pitch';
	import Arrow from '$lib/components/Arrow.svelte';
	import MarkedTitle from '$lib/components/MarkedTitle.svelte';

	/**
	 * The case under a tool's form, for whoever arrived cold, SET AS THE HOME IS
	 * SET: full-bleed bands, a 900 band title in cols 1–7 with its intro in 8–12,
	 * rows on hairlines under a 3px rule, and the method as the letter band (a
	 * marked claim left, the reasoning right). See `ToolPitch` for the order and
	 * for what it may never contain.
	 *
	 * The example's rows are a snippet because every tool's result has its own
	 * shape; its band head is data, so no page can show an example without saying
	 * whose material it is. The ink close with the second form is NOT here: it
	 * holds the tool's own fields, so the page draws it.
	 */
	let { pitch, example }: { pitch: ToolPitch; example: Snippet } = $props();
</script>

{#snippet rows(list: PitchRow[])}
	<ul class="facts">
		{#each list as row (row.name)}
			<li class="fact">
				<h3 class="fact-name">{row.name}</h3>
				<p class="fact-text">{row.text}</p>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="band" aria-labelledby="pitch-example">
	<div class="wide">
		<div class="grid-12 band-head">
			<MarkedTitle id="pitch-example" class="band-title" marked={pitch.example} />
			<p class="band-intro">{pitch.example.intro}</p>
		</div>
		{@render example()}
	</div>
</section>

<section class="band band-sheet" aria-labelledby="pitch-contents">
	<div class="wide">
		<div class="grid-12 band-head">
			<MarkedTitle id="pitch-contents" class="band-title" marked={pitch.contents} />
			<p class="band-intro">{pitch.contents.intro}</p>
		</div>
		{@render rows(pitch.contents.rows)}
	</div>
</section>

<section class="band letter" aria-labelledby="pitch-method">
	<div class="wide grid-12">
		<MarkedTitle id="pitch-method" class="letter-quote" marked={pitch.method} />
		<div class="letter-side">
			{#each pitch.method.points as point (point)}
				<p>{point}</p>
			{/each}
			<div class="issues">
				<h3 class="issues-title">{pitch.method.refusalsTitle}</h3>
				<ul class="refusals">
					{#each pitch.method.refusals as refusal (refusal)}
						<li>{refusal}</li>
					{/each}
				</ul>
				{#if pitch.issue}
					<a class="issues-all" href={pitch.issue.href} target="_blank" rel="noopener noreferrer"
						>{pitch.issue.title} <Arrow /></a
					>
				{/if}
			</div>
		</div>
	</div>
</section>

<section class="band band-sheet" aria-labelledby="pitch-faq">
	<div class="wide">
		<div class="grid-12 band-head">
			<MarkedTitle id="pitch-faq" class="band-title" marked={pitch.faq} />
		</div>
		{@render rows(pitch.faq.rows)}
	</div>
</section>
