<script lang="ts">
	/**
	 * Every tool shares the `ToolShell` shell, as do the pages that live outside
	 * `/tool/` (`/recursos`, `/skill`) — except a tool that is a poster
	 * (`poster: true` from its load), which runs its own full-bleed bands like the
	 * home and must not be centred in a column.
	 *
	 * The global header already links home, so that link isn't repeated here.
	 */
	import { page } from '$app/state';
	import ToolShell from '$lib/components/ToolShell.svelte';

	let { children } = $props();
</script>

{#if page.data.poster === true}
	{@render children?.()}
{:else}
	<ToolShell>{@render children?.()}</ToolShell>
{/if}
