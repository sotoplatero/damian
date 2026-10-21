<script lang="ts">
	import { splitHeadline } from '$lib/resources/list';
	import type { Marked } from '$lib/tools/pitch';

	/**
	 * A band headline with its one phrase on the mango marker (the Marked Phrase
	 * Rule). The marker itself is `.marker` in `app.css`, the same bar the home's
	 * letter quote carries; on ink, `.on-ink .marker` turns it into mango text,
	 * as the home's close does, because a mango bar under paper type is a smudge.
	 */
	let {
		marked,
		tag = 'h2',
		class: className = '',
		id
	}: { marked: Marked; tag?: 'h1' | 'h2'; class?: string; id?: string } = $props();

	const parts = $derived(splitHeadline(marked.title, marked.mark));
</script>

<svelte:element this={tag} class={className} {id}
	>{parts[0]}{#if parts[1]}<span class="marker">{parts[1]}</span>{/if}{parts[2]}</svelte:element
>
