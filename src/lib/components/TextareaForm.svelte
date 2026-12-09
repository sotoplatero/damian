<script lang="ts">
	/**
	 * A multi-line field with its button. `InlineForm`'s sibling.
	 *
	 * It exists because `InlineForm` is field and button ON ONE LINE, which only
	 * works for a URL or an address. A written idea needs room, so by default the
	 * button goes under it. `InlineForm` got no `multiline` flag because four forms
	 * use it and it would leave its name and its comment lying.
	 *
	 * In a textarea Enter has to make a new line, so it submits with Ctrl+Enter
	 * (Cmd+Enter on a Mac) and with the button. The note under it says so, because
	 * a shortcut nobody can see does not exist.
	 */
	let {
		value = $bindable(''),
		placeholder = '',
		/** The button's text at rest. */
		label,
		/** The button's text while it works. */
		busyLabel = label,
		busy = false,
		/** Fewest characters that can be sent. The same the server checks. */
		minLength = 0,
		maxLength,
		rows = 5,
		/** The note under it: the shortcut, or what is still missing. */
		hint = '',
		/**
		 * The button INSIDE the field, bottom right, the way a chat box carries it
		 * (`/tool/scene`, Damian, 8 December 2026). The default stacks the button
		 * under the field.
		 */
		inset = false,
		/**
		 * The field's accessible name. A placeholder is not one — it is an example,
		 * and it vanishes as soon as anybody types.
		 */
		fieldLabel = 'Tu idea',
		onsubmit
	}: {
		value?: string;
		placeholder?: string;
		label: string;
		busyLabel?: string;
		busy?: boolean;
		minLength?: number;
		maxLength?: number;
		rows?: number;
		hint?: string;
		inset?: boolean;
		fieldLabel?: string;
		onsubmit: () => void;
	} = $props();

	const ready = $derived(value.trim().length >= minLength);

	let form: HTMLFormElement | undefined = $state();

	function handle(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !ready) return;
		onsubmit();
	}

	/*
	 * Ctrl/Cmd+Enter goes through `requestSubmit`, not straight to `onsubmit`, so
	 * the browser's own validation runs first: a too-short idea gets the browser's
	 * message, in the visitor's language, instead of a keypress that does nothing.
	 */
	function keydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			form?.requestSubmit();
		}
	}
</script>

<!--
	The same ink frame as `InlineForm`, stacked at every width because a textarea
	needs the whole measure. THE BUTTON IS DISABLED FOR BEING BUSY, NEVER FOR BEING
	SHORT: it used to arrive greyed out, the page's one action reading as broken.
	`required` + `minlength` let the browser stop a short submit and say why.
-->
<form bind:this={form} onsubmit={handle}>
	<div class="frame" class:frame-stack={!inset} class:frame-inset={inset}>
		<textarea
			bind:value
			{placeholder}
			{rows}
			required
			minlength={minLength || undefined}
			maxlength={maxLength}
			disabled={busy}
			onkeydown={keydown}
			aria-label={fieldLabel}
			class="frame-field frame-area"
		></textarea>
		<button type="submit" disabled={busy} class="frame-button">
			{#if busy}<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>{/if}
			<span>{busy ? busyLabel : label}</span>
		</button>
	</div>
	{#if hint}<p class="muted mt-3">{hint}</p>{/if}
</form>
