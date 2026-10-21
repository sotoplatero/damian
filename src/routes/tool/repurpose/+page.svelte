<script lang="ts">
	import PageMeta from '$lib/components/PageMeta.svelte';
	import InlineForm from '$lib/components/InlineForm.svelte';
	import ResultCard from '$lib/components/ResultCard.svelte';
	import GateBox from '$lib/components/GateBox.svelte';
	import { ANCHOR_LABEL, FAMILY_LABEL, FAMILY_NOTE, formats } from '$lib/tools/repurpose/formats';
	import { postTool, revealResult } from '$lib/tools/client';
	import { toPlainText, type Piece } from '$lib/tools/repurpose/format';

	/* The page's copy. The gate names what's missing: urgency comes from seeing
	   the list, not from adjectives. */
	const t = {
		urlPlaceholder: 'https://tublog.com/tu-articulo',
		/** El nombre accesible del campo: el placeholder es un ejemplo, no una etiqueta. */
		urlFieldLabel: 'La dirección de tu artículo',
		urlButton: 'Sacar las notas',
		urlWorking: 'Leyendo tu artículo...',
		urlHint:
			'El enlace de un artículo tuyo ya publicado. Si una nota se apoya en algo que tu artículo no dice, o repite a otra, la tiro y la escribo de nuevo.',
		readLine: 'He leído {site}.',
		resultTitle: 'Cinco notas sacadas de tu artículo',
		lowConfidence:
			'Eso no parece un artículo entero, así que he supuesto bastante. Prueba con el enlace del artículo, no con la portada.',
		copyAction: 'Copiar',
		copiedAction: 'Copiado',
		restart: 'Probar con otro artículo',
		gateTitle: 'Y ahora lo que tu artículo abre y no cierra',
		gateBody:
			'Esas cinco salen de lo que ya escribiste. Quedan cuatro que no están ahí: la consecuencia que tu texto implica y no desarrolla, la objeción más fuerte que deja sin contestar, dónde deja de valer tu tesis, y la pregunta que queda abierta. Dime a dónde te las mando y te llegan las nueve, más el prompt para repetirlo por tu cuenta.',
		gatePlaceholder: 'tu@email.com',
		gateButton: 'Enviar',
		gateUnlocking: 'Escribiendo y enviando...',
		sentTitle: 'Van para tu correo',
		sentBody:
			'Las nueve notas van en el correo y el prompt manual, adjunto. Si en un par de minutos no lo ves, mira en spam.',
		errorUnreadable:
			'Esa página no me deja leerla. Prueba con otra, o pega el enlace del artículo en lugar de la portada.',
		errorBlocked:
			'Esa web me cierra la puerta cuando entro yo. Si el artículo está en un sitio con muro, prueba con otro.',
		errorNotFound: 'Ahí no hay nada. Revisa el enlace.',
		errorTimeout: 'Esa página ha tardado demasiado. Inténtalo otra vez.',
		errorEmpty:
			'He entrado, pero no he encontrado texto que leer. Pega el enlace del artículo, no el de la portada.',
		errorInvalidUrl: 'Esa dirección no parece válida.',
		errorInvalidEmail: 'Ese email no parece válido.',
		errorDisposable: 'Eso es un buzón de usar y tirar. Dame uno de verdad.',
		errorSendFailed: 'No he podido enviarte el correo. Inténtalo otra vez.',
		errorRateLimit: 'Has distribuido unos cuantos ya. Espera un rato y vuelve.',
		errorGeneric: 'Algo ha fallado por mi parte. Inténtalo otra vez.',
		errorOffline: 'No se pudo conectar. Revisa tu conexión.'
	};

	let busy = $state<'' | 'reading' | 'unlocking'>('');
	let error = $state('');
	let url = $state('');
	let article = $state<Record<string, string> | null>(null);
	let finalUrl = $state('');
	let site = $state('');
	let lowConfidence = $state(false);
	let pieces = $state<Piece[]>([]);
	let sent = $state(false);
	let email = $state('');

	const byId = $derived(new Map(pieces.map((piece) => [piece.id, piece])));
	const writtenFormats = $derived(formats.filter((format) => byId.has(format.id)));

	async function read() {
		busy = 'reading';
		error = '';
		try {
			const data = await postTool('/tool/repurpose', { step: 'extract', url }, t);
			article = data.article as Record<string, string>;
			pieces = data.pieces as Piece[];
			finalUrl = (data.url as string) ?? '';
			site = (data.site as string) ?? '';
			lowConfidence = data.confidence === 'baja';
			await revealResult();
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			busy = '';
		}
	}

	/**
	 * The other six pieces are written server-side and only ever sent by email.
	 * The email is the only place they exist, which is why the address is worth
	 * something.
	 */
	async function unlock() {
		busy = 'unlocking';
		error = '';
		try {
			await postTool('/tool/repurpose', { step: 'unlock', article, url: finalUrl, email, free: pieces }, t);
			sent = true;
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			busy = '';
		}
	}

	function restart() {
		busy = '';
		error = '';
		url = '';
		article = null;
		finalUrl = '';
		site = '';
		lowConfidence = false;
		pieces = [];
		sent = false;
		email = '';
	}
</script>

<PageMeta
	title="Distribuye tu artículo — Damian Soto"
	description="Nueve notas breves de un artículo, y cada una dice de qué parte del artículo sale: cinco con sus cifras, nombres y escenas, y cuatro que van a donde el artículo no llegó."
/>

{#if !pieces.length}
	<section class="screen-center">
		<article class="prose prose-xl prose-neutral max-w-none">
			<h1>Distribuye tu <strong>artículo</strong>.</h1>
			<p>
				<strong>Pega el enlace.</strong> Saco nueve notas breves y cada una te dice de qué parte de tu
				artículo sale: cinco con las cifras, los nombres y las escenas que ya escribiste, y cuatro que
				van a donde tu artículo no llegó.
			</p>
		</article>
		{#if error}<p class="mt-6 text-sm text-error">{error}</p>{/if}
		<div class="mt-8">
			<InlineForm
				bind:value={url}
				placeholder={t.urlPlaceholder}
				fieldLabel={t.urlFieldLabel}
				label={t.urlButton}
				busyLabel={t.urlWorking}
				busy={busy === 'reading'}
				inputmode="url"
				autocomplete="url"
				onsubmit={read}
			/>
			<p class="muted mt-2">{t.urlHint}</p>
		</div>
	</section>
{:else}
	<section id="resultado" class="space-y-6">
		<button type="button" class="link-quiet" onclick={restart}>← {t.restart}</button>
		<header class="prose prose-xl prose-neutral max-w-none">
			<h1>{t.resultTitle}</h1>
		</header>
		{#if site}<p class="muted">{t.readLine.replace('{site}', site)}</p>{/if}
		{#if lowConfidence}<p class="muted">{t.lowConfidence}</p>{/if}
		{#if error}<p class="text-sm text-error">{error}</p>{/if}

		<!-- The family heading and its line come from formats.ts, the same place the
		     emailed report reads them: the screen and the email calling these two
		     halves different things is how the warning on the other half stops
		     being a warning. -->
		<div>
			<h2 class="letter-heading">{FAMILY_LABEL.articulo}</h2>
			<p class="section-intro">{FAMILY_NOTE.articulo}</p>
		</div>

		{#each writtenFormats as format (format.id)}
			{@const written = byId.get(format.id)}
			{#if written}
				<ResultCard
					title={format.name}
					note={format.bestFor}
					copyText={toPlainText(written)}
					copyLabel={t.copyAction}
					copiedLabel={t.copiedAction}
				>
					<p class="body-text whitespace-pre-wrap">{written.text}</p>
					{#if written.ancla}
						<!-- The material this note stands on: the pitch made checkable.
						     Same line the email prints (`ANCHOR_LABEL`). -->
						<p class="muted mt-3">{ANCHOR_LABEL} «{written.ancla}»</p>
					{/if}
				</ResultCard>
			{/if}
		{/each}

		<GateBox
			{sent}
			bind:email
			busy={busy === 'unlocking'}
			gateTitle={t.gateTitle}
			gateBody={t.gateBody}
			sentTitle={t.sentTitle}
			sentBody={t.sentBody}
			placeholder={t.gatePlaceholder}
			label={t.gateButton}
			busyLabel={t.gateUnlocking}
			onsubmit={unlock}
		/>
	</section>
{/if}
