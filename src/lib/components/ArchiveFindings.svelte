<script lang="ts">
	import {
		ANALYSIS_COPY,
		fillCopy,
		habitLines,
		sectionLine,
		standoutLine,
		type Analysis
	} from '$lib/tools/archive/analysis';

	/**
	 * «Lo que mejor le funcionó», drawn. One component for the two places it
	 * appears — a visitor's real result on `/tool/archive`, and the example in the
	 * pitch under the form — so the example can never look different from what
	 * the tool actually hands over.
	 *
	 * Same words and order as the section at the top of the markdown
	 * (`ANALYSIS_COPY`). The method line comes before the list on purpose: a
	 * ranking without its rule is an opinion pretending to be a number.
	 *
	 * `heading` is false inside the pitch, where the section above already
	 * carries a title and a second one would stack two headings.
	 */
	let {
		analysis,
		origin,
		heading = true
	}: { analysis: Analysis; origin: string; heading?: boolean } = $props();

	const habits = $derived(habitLines(analysis));

	/** `12 mar 2025`: a standout's date, short enough to share its line. */
	function shortDate(iso: string): string {
		const at = Date.parse(iso);
		return Number.isFinite(at)
			? new Date(at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
			: '';
	}
</script>

<div>
	{#if heading}<h2 class="box-title">{ANALYSIS_COPY.title}</h2>{/if}
	<p class="muted mt-2">{fillCopy(ANALYSIS_COPY.method, { ranked: analysis.ranked })}</p>
	{#if analysis.standouts.length}
		<ol class="mt-5 border-t-[3px] border-ink">
			{#each analysis.standouts as standout (standout.post.slug)}
				<li class="border-b border-line py-3">
					<a
						class="link-quiet box-text font-bold"
						href={`${origin}/p/${standout.post.slug}`}
						target="_blank"
						rel="noopener">{standout.post.title}</a
					>
					<p class="muted mt-1">{shortDate(standout.post.date)} · {standoutLine(standout)}</p>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="box-text mt-4">{ANALYSIS_COPY.none}</p>
	{/if}
	{#if habits.length}<p class="box-text mt-5">{habits.join(' ')}</p>{/if}
	{#if analysis.sections.length}
		<p class="eyebrow mt-6">{ANALYSIS_COPY.sectionsTitle}</p>
		<ul class="mt-2 space-y-1">
			{#each analysis.sections as section (section.name)}
				<li class="muted">{sectionLine(section)}</li>
			{/each}
		</ul>
	{/if}
</div>
