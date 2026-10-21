<script lang="ts">
	import Arrow from '$lib/components/Arrow.svelte';
	import {
		ANALYSIS_COPY,
		fillCopy,
		formatLift,
		habitLines,
		sectionLine,
		type Analysis
	} from '$lib/tools/archive/analysis';

	/**
	 * «Lo que mejor le funcionó», drawn as the home draws its tools: rows on
	 * hairlines under a 3px ink rule, each row the whole click target. One
	 * component for the two places it appears — a visitor's real result and the
	 * example in the pitch — so the example can never look different from what the
	 * tool actually hands over.
	 *
	 * THE LIFT IS THE ROW'S FIGURE, set at title size on the mango marker: it is
	 * the one number this analysis exists to produce, and it is what makes a
	 * 20-like newsletter and a 2,000-like one comparable. The raw interactions sit
	 * under the title as a label, because they mean nothing without the lift.
	 *
	 * The method line goes ABOVE the rows: a ranking without its rule is an
	 * opinion pretending to be a number. The band head (title and intro) belongs
	 * to the page, which knows whether this is a result or an example.
	 */
	let { analysis, origin }: { analysis: Analysis; origin: string } = $props();

	const habits = $derived(habitLines(analysis));
	const number = (n: number) => Math.round(n).toLocaleString('es-ES');

	/** `26 jun 2026`. */
	function shortDate(iso: string): string {
		const at = Date.parse(iso);
		return Number.isFinite(at)
			? new Date(at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
			: '';
	}
</script>

<p class="findings-method">{fillCopy(ANALYSIS_COPY.method, { ranked: analysis.ranked })}</p>

{#if analysis.standouts.length}
	<ol class="standouts">
		{#each analysis.standouts as standout (standout.post.slug)}
			<li>
				<a
					class="standout"
					href={`${origin}/p/${standout.post.slug}`}
					target="_blank"
					rel="noopener noreferrer"
				>
					<span class="standout-lift">
						<span class="marker">{formatLift(standout.lift)}</span>
						<span class="standout-lift-note label">sobre lo normal</span>
					</span>
					<span class="standout-body">
						<span class="standout-name">{standout.post.title}</span>
						<span class="standout-meta label">
							{shortDate(standout.post.date)} · {number(standout.interactions)} interacciones
						</span>
					</span>
					<Arrow class="standout-go" />
				</a>
			</li>
		{/each}
	</ol>
{:else}
	<p class="standouts-none">{ANALYSIS_COPY.none}</p>
{/if}

{#if habits.length || analysis.sections.length}
	<div class="findings-habits">
		{#if habits.length}<p>{habits.join(' ')}</p>{/if}
		{#if analysis.sections.length}
			<ul>
				{#each analysis.sections as section (section.name)}
					<li>{sectionLine(section)}</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
