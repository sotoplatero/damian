<script lang="ts">
	import PageMeta from '$lib/components/PageMeta.svelte';
	import { tick } from 'svelte';
	import { copy as t } from '$lib/tools/newsletter/copy';
	import type { Measurements } from '$lib/tools/newsletter/checks';
	import {
		DIMENSIONS,
		EFFORT_LABEL,
		type AuditItem,
		type Dimension,
		type Severity,
		type Tally
	} from '$lib/tools/newsletter/rules';
	import InlineForm from '$lib/components/InlineForm.svelte';
	import type { AboutPass } from '$lib/tools/newsletter/about';

	/**
	 * What is shown for free, and why exactly this.
	 *
	 * The state, the counts and the six areas — each with what it covers — give
	 * the diagnosis at a glance and show the audit was complete: an area with no
	 * finding still says what was looked at. The rebuilt share card is the block
	 * that produces the «this is true»: not a judgement, just what is already set,
	 * seen from outside for the first time. And the first finding goes WHOLE, with
	 * its fix, because without it the visitor has to take the rest on trust.
	 *
	 * What stays covered travels as severity and area only, so there isn't a
	 * finding to pull out of the HTML. The About rewrite never comes down at all.
	 *
	 * The order and the labels are the email's: `report.ts` imports the same
	 * object from `$lib/tools/newsletter/copy.ts`. Before that this screen and the
	 * mail named the same blocks differently and read as two reports.
	 */

	type Preview = {
		site: string;
		name: string;
		card: { tagline: string; image: string | null; hasLogo: boolean };
		measurements: Measurements;
		tally: Tally;
		diagnosis: { veredicto: string; loQueSeEntiende: string; paraQuien: string } | null;
		first: AuditItem | null;
		locked: { severity: Severity; dimension: Dimension }[];
		hasRewrite: boolean;
		aboutStatus: AboutPass;
	};

	let url = $state('');
	let busy = $state<'' | 'analyzing' | 'sending'>('');
	let error = $state('');
	let preview = $state<Preview | null>(null);
	let email = $state('');
	/** El informe completo ya ha salido por correo. */
	let sent = $state(false);

	/**
	 * Una palabra, un color y un ancho por gravedad. Rojo solo para lo que de
	 * verdad sangra. El ancho es lo que rellena la barra de cada dimensión: dice
	 * cuánto pesa lo peor que hay ahí, no una nota — las notas se quitaron.
	 */
	const SEVERITY: Record<Severity, { label: string; chip: string; width: number }> = {
		grave: { label: 'Grave', chip: 'bg-error/15 text-error', width: 100 },
		medio: { label: 'Importante', chip: 'bg-ink/10 text-ink', width: 65 },
		leve: { label: 'Menor', chip: 'bg-line text-muted', width: 30 },
		oportunidad: { label: 'Libre', chip: 'bg-brand/10 text-brand', width: 45 }
	};

	/** El titular, de una regla de una línea. Ver `tally` en rules.ts. */
	const STATE_LINE: Record<Tally['state'], string> = {
		roto: 'Hay algo roto.',
		fugas: 'Funciona, y tiene fugas.',
		sano: 'Está sano.'
	};

	/** «3 hallazgos, 1 grave» — un recuento, que es un hecho y no un juicio. */
	function countLine(tally: Tally): string {
		if (!tally.total) return 'Ni un hallazgo';
		const parts = [`${tally.total} ${tally.total === 1 ? 'hallazgo' : 'hallazgos'}`];
		if (tally.grave) parts.push(`${tally.grave} grave${tally.grave === 1 ? '' : 's'}`);
		if (tally.medio) parts.push(`${tally.medio} importante${tally.medio === 1 ? '' : 's'}`);
		if (tally.oportunidad) parts.push(`${tally.oportunidad} de terreno libre`);
		return parts.join(', ');
	}

	const dimensions = Object.keys(DIMENSIONS) as Dimension[];

	/**
	 * Where the criteria come from (December 2026 research, 18 sources published on
	 * Substack). Named on the page because the About tool this replaced credited
	 * its sources, and an audit that hides whose criteria it applies is asking to
	 * be trusted on its word. The first two audited real publications and counted.
	 */
	const SOURCES = [
		{ name: 'Mike Thomson', href: 'https://ceators.substack.com/p/i-audited-10-small-substacks-writing' },
		{ name: 'Nate Silver', href: 'https://www.natesilver.net/p/the-media-has-newsletter-envy' },
		{ name: 'Sinem Günel y Jari Roomer', href: 'https://writebuildscale.substack.com/p/i-audited-a-substack-with-5000-subscribers' },
		{ name: 'Iván López', href: 'https://escribirycobrar.substack.com/p/02-tu-lector-se-va-en-10-segundos' },
		{ name: 'Toni Herrera', href: 'https://toniherrera.substack.com/p/como-crear-tu-pagina-de-inicio-en' },
		{ name: 'Veronica Llorca-Smith', href: 'https://limoneros.substack.com/p/como-disenar-tu-pagina-de-bienvenida' },
		{ name: 'la guía de Substack', href: 'https://on.substack.com/p/guide-website-customization-organization' }
	];

	function errorFor(code: unknown): string {
		if (code === 'unreadable') return t.errorUnreadable;
		if (code === 'disposable') return t.errorDisposable;
		if (code === 'invalid_email') return t.errorInvalidEmail;
		if (code === 'send_failed') return t.errorSendFailed;
		if (code === 'rate_limit') return t.errorRateLimit;
		return t.errorGeneric;
	}

	async function post(payload: Record<string, unknown>) {
		const response = await fetch('/tool/newsletter', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(errorFor(data?.error));
		return data;
	}

	async function analyze() {
		busy = 'analyzing';
		error = '';
		try {
			preview = await post({ step: 'analyze', url });
			await tick();
			document.getElementById('informe')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			busy = '';
		}
	}

	/** El informe completo no baja al navegador: se genera y se envía en el servidor. */
	async function send() {
		busy = 'sending';
		error = '';
		try {
			await post({ step: 'unlock', url, email });
			sent = true;
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			busy = '';
		}
	}

	function restart() {
		url = '';
		preview = null;
		email = '';
		sent = false;
		error = '';
		busy = '';
	}

	const total = $derived(preview ? 1 + preview.locked.length : 0);

	const gateBody = $derived(
		!preview
			? ''
			: (preview.locked.length ? t.gateBody : t.gateBodyClean)
					.replace('{rest}', String(preview.locked.length))
					.replace('{quickWins}', String(preview.tally.quickWins))
					.replace('{about}', preview.hasRewrite ? t.gateAbout : '')
	);
</script>

<PageMeta
	title="Audita tu newsletter entera — Damian Soto"
	description="Pega tu Substack: leo tu portada, tu «Acerca de» y tus últimos números, y te digo qué falla, con la cita que lo prueba y el arreglo escrito. Sin pedirte acceso a tus estadísticas."
/>

{#snippet introBlock()}
	<article class="prose prose-xl prose-neutral max-w-none">
		<h1>Audita tu newsletter <mark>entera</mark>.</h1>
		<p>
			<strong>Pega la dirección de tu Substack.</strong> Leo tu portada, tu «Acerca de» y tus
			últimos números enteros, y te digo qué falla, con la cita que lo prueba y el arreglo escrito.
		</p>
	</article>
{/snippet}

<!-- Under the field: what it does not need, and where the criteria come from.
     Naming the sources is the same honesty as the quote on every finding. -->
{#snippet noteBlock()}
	<p class="muted mt-6">
		No te pido acceso a tus estadísticas: todo sale de lo que enseñas en público. Lo que miro
		sale de quienes auditan newsletters en Substack y publican cómo:
		{#each SOURCES as source, i (source.href)}<a
				class="link"
				target="_blank"
				rel="noopener noreferrer"
				href={source.href}>{source.name}</a
			>{i < SOURCES.length - 2 ? ', ' : i === SOURCES.length - 2 ? ' y ' : '.'}{/each}
	</p>
{/snippet}

{#if !preview}
	{@render introBlock()}
	{#if error}<p class="mt-6 text-sm text-error">{error}</p>{/if}
	<div class="mt-8">
		<InlineForm
			bind:value={url}
			placeholder={t.urlPlaceholder}
			fieldLabel={t.urlFieldLabel}
			label={t.urlButton}
			busyLabel={t.urlScanning}
			busy={busy === 'analyzing'}
			inputmode="url"
			autocomplete="url"
			onsubmit={analyze}
		/>
	</div>
	{@render noteBlock()}
{:else}
	{@render introBlock()}
	{#if error}<p class="mt-6 text-sm text-error">{error}</p>{/if}

	<section id="informe" class="mt-10 space-y-6">
		<p class="muted">{t.readLine.replace('{site}', preview.site)}</p>

		<!-- El estado y el recuento. Va primero porque es lo único que se entiende
		     sin leer nada. Aquí había una nota sobre 100: se quitó porque cualquier
		     agregado sobre los hallazgos empeora cuando el tool encuentra más cosas.
		     El motivo largo está en `tally`, en rules.ts. -->
		<div class="box">
			<p class="section-title">{STATE_LINE[preview.tally.state]}</p>
			<p class="body-text mt-2">
				<strong>{countLine(preview.tally)}.</strong>
				{#if preview.tally.quickWins}
					{preview.tally.quickWins === 1
						? ' Uno se hace hoy mismo.'
						: ` ${preview.tally.quickWins} se hacen hoy mismo.`}
				{/if}
			</p>
			{#if preview.diagnosis?.veredicto}
				<p class="body-text mt-3">{preview.diagnosis.veredicto}</p>
			{:else if !preview.diagnosis}
				<p class="muted mt-3">{t.unreadIssues}</p>
			{/if}

			<div class="mt-5 grid gap-4 sm:grid-cols-3">
				{#each dimensions as dimension (dimension)}
					{@const d = preview.tally.byDimension[dimension]}
					<div>
						<div class="flex items-baseline justify-between gap-2">
							<p class="eyebrow">{DIMENSIONS[dimension]}</p>
							<p class="text-sm font-bold">{d.total || '—'}</p>
						</div>
						<!-- La barra dice cuánto pesa lo peor de esa dimensión, no una nota. -->
						<div class="meter mt-1">
							<span style="width: {d.worst ? SEVERITY[d.worst].width : 0}%"></span>
						</div>
						<!-- What was looked at: «—» means nothing found THERE, not nothing checked. -->
						<p class="muted mt-1">
							{dimension === 'acerca' && preview.aboutStatus === 'unread'
								? t.aboutUnread
								: dimension === 'acerca' && preview.aboutStatus === 'failed' && !d.total
									? t.aboutFailed
									: t.dimensionScope[dimension]}
						</p>
					</div>
				{/each}
			</div>
			<p class="muted mt-4">{t.stateNote}</p>
		</div>

		<!-- Las cifras: lo único que nadie puede discutir. -->
		<div class="box grid grid-cols-2 gap-4 sm:grid-cols-4">
			{#each [
				{ k: t.labelPosts, v: String(preview.measurements.posts) },
				{ k: t.labelEvery, v: `${preview.measurements.cadenceMedianDays} días` },
				{ k: t.labelLast, v: `hace ${preview.measurements.daysSinceLast} d` },
				{ k: t.labelEngagement, v: `${preview.measurements.engagementPerPost}/post` }
			] as stat (stat.k)}
				<div>
					<p class="eyebrow">{stat.k}</p>
					<p class="text-xl font-bold">{stat.v}</p>
				</div>
			{/each}
		</div>

		<!-- La tarjeta reconstruida. No es un juicio: es lo que ya tiene puesto,
		     visto desde fuera. De todo el informe es lo que más convence. -->
		<div class="box">
			<p class="eyebrow">{t.labelCard}</p>
			<div class="mt-3 border border-line">
				{#if preview.card.image}
					<!-- Su imagen de verdad, servida por Substack. Sin referrer y con
					     proporción fija: si tarda o falla, la tarjeta no salta. -->
					<img
						src={preview.card.image}
						alt=""
						loading="lazy"
						referrerpolicy="no-referrer"
						class="aspect-[1.91/1] w-full rounded-t-lg border-b border-line object-cover"
					/>
				{:else}
					<div
						class="flex aspect-[1.91/1] items-center justify-center rounded-t-lg border-b border-line bg-line/40"
					>
						<p class="muted px-4 text-center">{t.cardNoImage}</p>
					</div>
				{/if}
				<div class="p-4">
					<p class="muted">{preview.site}</p>
					<p class="box-title mt-1">{preview.name || t.cardNoName}</p>
					{#if preview.card.tagline}
						<p class="mt-1 text-soft">{preview.card.tagline}</p>
					{:else}
						<p class="muted mt-1 italic">{t.cardNoTagline}</p>
					{/if}
				</div>
			</div>
		</div>

		<!-- Para quién escribe. Nadie se lo dice nunca, y es lo que más sorprende. -->
		{#if preview.diagnosis?.paraQuien}
			<article class="box">
				<p class="eyebrow">{t.labelAudience}</p>
				<p class="body-text mt-1">{preview.diagnosis.paraQuien}</p>
				<p class="muted mt-3">{t.audienceNote}</p>
			</article>
		{/if}

		<!-- El nicho: el juicio que demuestra que la auditoría vale algo. -->
		{#if preview.diagnosis?.loQueSeEntiende}
			<article class="box">
				<p class="eyebrow">{t.labelNiche}</p>
				<p class="body-text mt-1">{preview.diagnosis.loQueSeEntiende}</p>
			</article>
		{/if}

		<!-- El primero, completo y con su arreglo. Es la prueba. -->
		{#if preview.first}
			{@const f = preview.first}
			<article class="box">
				<div class="flex items-center justify-between gap-3">
					<p class="eyebrow">{t.labelFirst.replace('{total}', String(total))}</p>
					<span class="chip {SEVERITY[f.severity].chip}">{SEVERITY[f.severity].label}</span>
				</div>
				<p class="box-title mt-2">{f.hecho}</p>
				{#if f.evidencia}
					<!-- Si lo encontró leyendo, la evidencia es una cita literal ya
					     verificada contra el original: se enseña como cita. -->
					{#if f.origen === 'abierto'}
						<blockquote class="mt-2 border-l-2 border-line pl-3 text-soft">{f.evidencia}</blockquote>
					{:else}
						<p class="mt-1 text-soft">{f.evidencia}</p>
					{/if}
				{/if}
				<p class="muted mt-3">{DIMENSIONS[f.dimension]} · {EFFORT_LABEL[f.effort]}</p>
				<div class="mt-4 border-t border-line pt-4">
					<p class="eyebrow">{t.labelFix}</p>
					<p class="body-text mt-1">{f.propuesta}</p>
				</div>
			</article>
		{/if}

		<!-- El muro -->
		<section class="box bg-line/40">
			{#if sent}
				<h2 class="section-title">{t.sentTitle}</h2>
				<p class="section-intro">{t.sentBody}</p>
			{:else}
				<h2 class="section-title">{t.gateTitle}</h2>
				<p class="section-intro">{gateBody}</p>
				<div class="mt-4">
					<InlineForm
						type="email"
						bind:value={email}
						placeholder={t.gatePlaceholder}
						label={t.gateButton}
						busyLabel={t.gateSending}
						busy={busy === 'sending'}
						inputmode="email"
						autocomplete="email"
						onsubmit={send}
					/>
				</div>
			{/if}
		</section>

		<button type="button" onclick={restart} class="link-quiet">{t.restart}</button>
		{@render noteBlock()}
	</section>
{/if}
