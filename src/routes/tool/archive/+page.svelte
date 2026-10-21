<script lang="ts">
	import PageMeta from '$lib/components/PageMeta.svelte';
	import { errorMessage } from '$lib/tools/client';
	import type { ArchivePost } from '$lib/server/substack-archive';
	import {
		BODY_CAP,
		bodyCandidates,
		buildExport,
		exportFileName,
		minutesPhrase,
		monthsCovered,
		type ExportPub
	} from '$lib/tools/archive/export';
	import { zip } from '$lib/tools/archive/zip';
	import { analyze, ANALYSIS_COPY, type Analysis } from '$lib/tools/archive/analysis';
	import Arrow from '$lib/components/Arrow.svelte';
	import MarkedTitle from '$lib/components/MarkedTitle.svelte';
	import { EXAMPLE, PITCH } from '$lib/tools/archive/pitch';
	import ArchiveFindings from '$lib/components/ArchiveFindings.svelte';
	import ToolPitch from '$lib/components/ToolPitch.svelte';

	/**
	 * THE LOOP LIVES HERE, and that is the point of the tool's shape.
	 *
	 * A post body is one request to Substack, so a whole archive is hundreds or
	 * thousands of them and no serverless function can sit through that. What
	 * survives between requests is this tab: it asks the server for one batch of
	 * bodies at a time, keeps them, and builds the zip itself when the archive runs
	 * out or when the visitor has had enough.
	 *
	 * Which is why the copy dwells on the tab staying open. It is not a caveat, it
	 * is how the thing works.
	 */

	/* The page's copy.
	 *
	 * WHO THIS IS FOR: reading SOMEBODY ELSE'S newsletter — the one you want to
	 * study, or keep, or hand to a model. Your own archive Substack exports for you,
	 * so copy written as "tu newsletter" sent people looking for a button they
	 * already had.
	 *
	 * Three things are said BEFORE the field, not in the confirmation where they
	 * would arrive once they no longer matter: that the address subscribes them,
	 * that it is one download per address, and that the writing inside belongs to
	 * whoever wrote it. */
	const t = {
		urlLabel: 'La dirección de la newsletter',
		urlPlaceholder: 'lanewsletter.substack.com',
		emailLabel: 'Tu email',
		emailPlaceholder: 'tu@email.com',
		button: 'Descargar el archivo',
		starting: 'Leyendo el índice...',
		/* Lo único que se dice bajo el formulario. Antes había tres notas más —el
		   límite de una por dirección, que el tuyo lo exporta Substack, y de quién
		   es lo que hay dentro— y sobraban ahí: la primera pantalla solo tiene que
		   decir el precio. Lo demás vive donde importa: la propiedad, en el estado
		   final y en la cabecera del markdown; el límite, en su mensaje de error. */
		priceNote: 'Al dejar tu email te suscribes a Objeto Brillante, mi newsletter.',
		ownership:
			'Lo que hay dentro lo escribió quien lo escribió y sigue siendo suyo: no lo publiques como si fuera tuyo.',

		capTitle: 'Tengo los {done} más recientes',
		capBody:
			'Son los posts {range}. Esta publicación tiene {total} en total, así que faltan {rest}: bajarlos son {minutes} más con la pestaña abierta.',
		capWhy:
			'Paro aquí porque ciento cincuenta viene a ser el último año de una newsletter que escribe cada semana. No es un límite técnico: si los quieres todos, dilo.',
		capDownload: 'Descargar estos {done}',
		capContinue: 'Seguir con los {rest} que faltan',

		progress: '{done} de {total} posts',
		progressNote:
			'Cada post es una petición a Substack, así que esto va a su ritmo. **No cierres la pestaña**: lo que ya ha llegado vive aquí, y el zip se arma al final.',
		eta: 'Le quedan unos {minutes} min',
		etaSoon: 'Va a acabar enseguida',
		pausedNote:
			'Substack ha pedido una pausa (son demasiadas peticiones seguidas). Sigo en {seconds} s y a partir de ahí voy más despacio, para no volver a chocarme. No toques nada.',
		retryNote: 'Se ha atascado una tanda. Lo intento otra vez en {seconds} s.',
		stop: 'Parar y descargar lo que llevo',
		stopping: 'Acabando la tanda en curso...',
		zipping: 'Armando el zip...',

		doneTitle: 'Ya lo tienes',
		doneBody:
			'{file}: un solo markdown con el índice de las {posts} entradas y los {bodies} posts enteros seguidos.',
		donePartial:
			'{file}: un solo markdown con {bodies} de los {asked} posts. El índice va completo, con las {posts} entradas.',
		doneSave: 'Guardar el zip',
		doneNoAsk:
			'Debería haberse descargado solo. Si tu navegador no ha preguntado nada y no aparece en tus descargas, dale al botón.',
		mailSending: 'Te lo estoy mandando también por correo...',
		mailSent: 'Y te lo he mandado por correo, adjunto: ahí lo tienes aunque pierdas el zip.',
		mailTooBig:
			'Por correo no cabe (el zip pasa de cuatro megas), así que esta descarga es la única copia. Guárdala.',
		mailFailed: 'El correo no ha salido, pero el zip lo tienes aquí. Es la copia que cuenta.',
		cervantesTitle: 'Y ahora que tienes el texto.',
		/* The intro beside the visitor's own analysis band. */
		findingsIntro: '{name}, con las cifras que enseña hoy.',
		cervantesBody:
			'Cervantes es una carpeta que lee una newsletter entera para aprender cómo escribe y luego redacta contigo. Este markdown es justo lo que se come.',
		cervantesLink: 'Descargar Cervantes',
		doneNotes: 'Del contenido, que la cabecera del propio markdown explica largo:',
		noteFeed:
			'El archivo completo no ha contestado, así que esto sale del RSS: solo los 20 posts más recientes, y sin likes ni comentarios.',
		noteTruncated:
			'El archivo es tan largo que la lectura tocó su tope: hay posts más antiguos que no están en el índice.',
		notePaid:
			'De los posts de pago solo se puede leer lo que Substack muestra sin suscripción, así que esos cuerpos pueden estar cortados.',
		noteImported:
			'Algunas entradas llevan fecha anterior a la propia publicación. Pasa cuando el archivo se importó de otro sitio: Substack les pone fecha de relleno.',
		noteMissing:
			'{missing} posts se quedaron sin cuerpo: están en el índice igual, con su fecha y su enlace, marcados «solo en el índice».',
		restart: 'Descargar otra',

		errorUnreadable:
			'No he podido leer esa publicación. Tiene que ser una newsletter de Substack pública.',
		errorInvalidUrl: 'Esa dirección no me sirve. Pega la de la newsletter, tal cual.',
		errorNotFound: 'Ahí no hay nada. Comprueba la dirección.',
		errorBlocked: 'Substack no me ha dejado leerla ahora mismo. Prueba en un rato.',
		errorTimeout: 'Ha tardado demasiado en contestar. Prueba otra vez.',
		errorEmpty: 'Eso no parece una newsletter de Substack.',
		errorInvalidEmail: 'Ese email no parece válido.',
		errorDisposable: 'Eso es un buzón de usar y tirar. Dame uno de verdad.',
		errorAlreadyUsed:
			'Con esa dirección ya te llevaste un archivo. Es una por dirección; busca el zip en tus descargas.',
		errorRateLimit: 'Has pedido esto unas cuantas veces. Espera un rato y vuelve.',
		errorPassExpired: 'La sesión de descarga ha caducado. Vuelve a empezar y no cierres la pestaña.',
		errorStalled:
			'La descarga se ha atascado del todo. Aquí abajo tienes lo que llegó hasta ahora.',
		errorGeneric: 'Algo ha fallado por mi parte. Inténtalo otra vez.',
		errorOffline: 'No se pudo conectar. Revisa tu conexión.'
	};

	const ENDPOINT = '/tool/archive/api';
	/**
	 * How many slugs to offer per call.
	 *
	 * Not "as many as fit": the count on the button only moves when a batch returns,
	 * and a batch that runs to the server's 40 s deadline leaves the number sitting
	 * still for forty seconds. Measured, a batch of 150 consumed 116 of them in exactly
	 * that time. Fifty comes back in about seventeen seconds, so the count keeps
	 * moving and the cost is a few more round trips.
	 */
	const CHUNK = 50;
	/**
	 * The wait between post pages, asked of the server and DOUBLED EVERY TIME
	 * SUBSTACK REFUSES.
	 *
	 * Coming back at the same rate after a 429 earns another 429: measured on an
	 * 84-post publication, two pauses in a single download. Batch size is not the
	 * lever — what Substack counts is requests per second, and a smaller batch only
	 * means more round trips at the same pace. So the pace itself gives way: 100 ms
	 * (the measured 2.9 posts/s), then 200, then 400, then 800, where the server
	 * stops it. It never speeds back up: within one download, a bucket that was
	 * empty once is not to be trusted twice.
	 */
	const SPACING_START_MS = 100;
	const SPACING_MAX_MS = 800;
	/** After a 429. Measured: capacity is back about 31 s after it runs out. */
	const PAUSE_S = 40;
	/** After a batch that simply failed. Shorter: this is a hiccup, not a refusal. */
	const RETRY_S = 6;
	const MAX_FAILURES = 3;
	/**
	 * A post page's own round trip, without the wait around it.
	 *
	 * Measured: 2.9 posts a second sustained at 100 ms of spacing, so the request
	 * itself costs the rest of those 345 ms. It is kept apart from the spacing
	 * because the spacing changes underfoot, and an ETA computed off a fixed 2.9/s
	 * would promise two minutes while the loop takes six.
	 */
	const BODY_TRIP_MS = 245;
	/**
	 * Por encima de esto no se intenta el correo. Vercel corta el cuerpo de una
	 * petición en 4,5 MB y contesta 413 antes de que corra nuestro código, así que
	 * el aviso se da aquí, con la descarga ya hecha. Medido: un archivo de 1300
	 * posts pesa unos 800 KB, así que esto queda muy lejos.
	 */
	const MAIL_MAX_BYTES = 4 * 1024 * 1024;

	type StartPayload = {
		pass: string;
		slug: string;
		pub: ExportPub;
		posts: ArchivePost[];
		truncated: boolean;
		fromFeed: boolean;
	};

	type Phase = 'form' | 'starting' | 'reading' | 'paused' | 'atCap' | 'zipping' | 'done';

	let url = $state('');
	let email = $state('');
	let phase = $state<Phase>('form');
	let error = $state('');
	let notice = $state('');
	let countdown = $state(0);
	let stopAsked = $state(false);

	/** Posts this publication has that are worth a body: the loop's whole job. */
	let asked = $state(0);
	/** Bodies in hand. */
	let fetched = $state(0);
	/** Slugs already spent, body or not — the cap counts requests, not successes. */
	let attempted = $state(0);
	/** Where the loop stops for now: `BODY_CAP` first, everything if asked. */
	let target = $state(0);
	/**
	 * The months the bodies in hand cover, «de agosto de 2025 a agosto de 2026».
	 *
	 * Computed when the loop pauses at the cap rather than read from `bodies` in the
	 * markup: `bodies` is a Map held outside the reactive graph, and a template that
	 * reads it only repaints correctly because `phase` happens to change at the same
	 * moment. Svelte says so out loud, and it is right.
	 */
	let capRange = $state('');
	let done = $state<{ file: string; bodies: number; asked: number; posts: number; notes: string[] } | null>(
		null
	);
	/** Cómo ha ido el correo, que se manda después de la descarga y no la bloquea. */
	let mail = $state<'sending' | 'sent' | 'too_big' | 'failed' | ''>('');
	/**
	 * El zip, vivo mientras se vea la pantalla final.
	 *
	 * LA DESCARGA AUTOMÁTICA NO SIEMPRE OCURRE, y es el navegador quien decide: el
	 * click sale minutos después del último gesto de la persona, y Safari (iOS sobre
	 * todo) no descarga sin activación del usuario. El fichero solo existe en esta
	 * pestaña, así que si ese click se pierde no hay dónde volver a pedirlo. De ahí
	 * el botón del estado final: un click de verdad sobre el mismo blob.
	 */
	let saveHref = $state('');
	/**
	 * The pace asked of the server, which only ever gets slower. See
	 * `SPACING_START_MS`.
	 *
	 * Reactive because the ETA hangs off it: once the loop has slowed down, an
	 * estimate at the old rate is a promise the download can't keep.
	 */
	let spacing = $state(SPACING_START_MS);
	/**
	 * What worked, computed from the index the moment `start` returns it. It goes
	 * on screen BEFORE the bodies arrive: the download takes minutes, and this is
	 * the part of the result that doesn't have to wait for them.
	 */
	let findings = $state<{ analysis: Analysis; origin: string; name: string } | null>(null);

	/**
	 * The loop's own state, deliberately NOT reactive: it is read by `pump` and
	 * written once per batch, and the three numbers above are what the screen
	 * needs. Keeping the map and the queue out here is what lets the loop stop at
	 * the cap, ask, and carry on where it left off.
	 */
	let session: StartPayload | null = null;
	let queue: string[] = [];
	let bodies = new Map<string, string>();

	const ready = $derived(url.trim().length > 0 && email.trim().length > 0);
	const goal = $derived(Math.min(target, asked));
	const postsPerSecond = $derived(1000 / (spacing + BODY_TRIP_MS));
	const minutesLeft = $derived(Math.ceil((goal - attempted) / postsPerSecond / 60));
	const missing = $derived(asked - attempted);
	/** Trabajando: el formulario sigue ahí, pero no se toca. */
	const working = $derived(
		phase === 'starting' || phase === 'reading' || phase === 'paused' || phase === 'zipping'
	);
	const showForm = $derived(phase === 'form' || working);
	const buttonLabel = $derived(
		phase === 'starting'
			? t.starting
			: phase === 'zipping'
				? t.zipping
				: working
					? fill(t.progress, { done: fetched, total: goal })
					: t.button
	);

	function fill(template: string, values: Record<string, string | number>): string {
		return Object.entries(values).reduce(
			(text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
			template
		);
	}

	/** **bold** → <strong>, for the one line that needs it. */
	function bold(text: string): string {
		return text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	}

	async function post<T>(payload: Record<string, unknown>): Promise<T> {
		const response = await fetch(ENDPOINT, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const data = await response.json().catch(() => ({}));
		if (!response.ok) {
			const code = (data as { error?: string })?.error;
			const message =
				code === 'pass_expired'
					? t.errorPassExpired
					: errorMessage(t, code, (data as { reason?: string })?.reason);
			throw new Error(message);
		}
		return data as T;
	}

	/** A visible wait. Nothing is happening and the page has to say why. */
	async function wait(seconds: number): Promise<void> {
		countdown = seconds;
		while (countdown > 0 && !stopAsked) {
			await new Promise((resolve) => setTimeout(resolve, 1000));
			countdown -= 1;
		}
		countdown = 0;
	}

	async function run() {
		if (!ready) return;
		phase = 'starting';
		error = '';
		notice = '';
		stopAsked = false;
		fetched = 0;
		attempted = 0;

		try {
			session = await post<StartPayload>({ step: 'start', url, email });
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
			phase = 'form';
			return;
		}

		const analysis = analyze(session.posts, session.pub.createdAt, new Date(), session.fromFeed);
		findings = analysis
			? { analysis, origin: session.pub.origin, name: session.pub.name }
			: null;

		const candidates = bodyCandidates(session.posts);
		asked = candidates.length;
		queue = candidates.map((post) => post.slug);
		bodies = new Map();
		// The first goal is the cap, not the archive. See `BODY_CAP`: it is where the
		// download stops and ASKS, because 150 posts is about the last year and a
		// whole archive can be a quarter of an hour.
		target = Math.min(BODY_CAP, asked);

		await pump();
	}

	/** Works the queue down to `target`, or until Substack or the visitor says otherwise. */
	async function pump() {
		if (!session) return;
		phase = 'reading';
		let failures = 0;

		while (queue.length && !stopAsked && attempted < target) {
			let batch: { markdown: Record<string, string>; consumed: number; stoppedBy: string };
			try {
				batch = await post({
					step: 'batch',
					slug: session.slug,
					email,
					pass: session.pass,
					spacing,
					// Never past the target: overshooting the cap would fetch posts
					// nobody asked for and then throw them away.
					slugs: queue.slice(0, Math.min(CHUNK, target - attempted))
				});
				failures = 0;
			} catch (caught) {
				// A batch that fails takes nothing with it: the queue is untouched, so
				// the same slugs are simply offered again.
				failures += 1;
				if (caught instanceof Error && caught.message === t.errorPassExpired) {
					error = t.errorPassExpired;
					break;
				}
				if (failures >= MAX_FAILURES) {
					error = t.errorStalled;
					break;
				}
				notice = fill(t.retryNote, { seconds: RETRY_S });
				phase = 'paused';
				await wait(RETRY_S);
				notice = '';
				phase = 'reading';
				continue;
			}

			for (const [slug, markdown] of Object.entries(batch.markdown)) bodies.set(slug, markdown);
			// By what the server consumed, not by what came back with a body: a post
			// that answers empty must not be asked for again. Same trap as the archive
			// walk's `offset += received.length`.
			const consumed = Math.max(batch.consumed, 0);
			queue = queue.slice(consumed);
			attempted += consumed;
			fetched = bodies.size;

			if (batch.stoppedBy === 'blocked') {
				// Slower from here on, whether or not there is anything left to wait
				// for: the refusal is the measurement. See `SPACING_START_MS`.
				spacing = Math.min(spacing * 2, SPACING_MAX_MS);
				if (queue.length && !stopAsked && attempted < target) {
					notice = '';
					phase = 'paused';
					await wait(PAUSE_S);
					phase = 'reading';
				}
			}
		}

		// Out of posts, or told to stop: build the file. Stopped at the cap with more
		// left: ask, because "the last year" and "everything" are both reasonable and
		// only one of them is the visitor's.
		if (!queue.length) return finish('complete');
		if (stopAsked || error) return finish('stopped');
		capRange = session ? monthsCovered(session.posts, bodies) : '';
		phase = 'atCap';
	}

	/** The visitor wants the lot. Same queue, same pass, no ceiling. */
	async function continueAll() {
		target = asked;
		await pump();
	}

	async function finish(stoppedBy: 'complete' | 'cap' | 'stopped') {
		const start = session;
		if (!start) return;
		phase = 'zipping';
		const generatedAt = new Date();
		const { entries, summary } = buildExport({
			pub: start.pub,
			slug: start.slug,
			posts: start.posts,
			bodies,
			truncated: start.truncated,
			fromFeed: start.fromFeed,
			bodiesStoppedBy: stoppedBy,
			siteOrigin: location.origin,
			generatedAt
		});

		const file = exportFileName(start.slug, generatedAt);
		const bytes = await zip(entries, generatedAt);
		const blob = new Blob([bytes], { type: 'application/zip' });
		const href = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = href;
		link.download = file;
		// In the document before the click: a detached anchor's `download` is
		// honoured by most browsers and ignored by some, and when it is ignored the
		// tab NAVIGATES to the blob instead — which throws away every body this loop
		// spent minutes collecting. Appending costs one line.
		link.style.display = 'none';
		document.body.append(link);
		link.click();
		link.remove();
		// NO se revoca aquí. Revocarlo en el acto cancela la descarga en algunos
		// navegadores, y con un temporizador dejaría muerto el botón de la pantalla
		// final justo cuando hace falta —cuando el click automático se ha perdido—.
		// Vive hasta que se empieza otra descarga (`restart`).
		saveHref = href;

		done = {
			file,
			bodies: bodies.size,
			asked,
			posts: start.posts.length,
			notes: [
				start.fromFeed && 'feed',
				start.truncated && 'truncated',
				asked - bodies.size > 0 && 'missing',
				summary.paid > 0 && 'paid',
				summary.importedDates > 0 && 'imported'
			].filter((code): code is string => typeof code === 'string')
		};
		// El correo va después de la descarga y no la retiene: el zip ya está en el
		// disco, y si el envío falla la persona no ha perdido nada.
		void mailIt(start, file, bytes);
		phase = 'done';
	}

	/**
	 * Manda el zip por correo, adjunto.
	 *
	 * El fichero solo existe aquí —se ha armado en esta pestaña, tanda a tanda—, así
	 * que para que llegue por correo hay que subirlo. Va como cuerpo binario y no en
	 * JSON ni en base64: Vercel corta el cuerpo de una petición en 4,5 MB y base64
	 * se gastaría un tercio de eso en codificar.
	 *
	 * Las cabeceras llevan la reclamación (el mismo pase firmado que las tandas) y
	 * las CIFRAS del resumen, no la frase: una cabecera es latin-1 y «índice» la
	 * rompe. El español lo escribe el servidor.
	 */
	async function mailIt(start: StartPayload, file: string, bytes: Uint8Array) {
		if (bytes.length > MAIL_MAX_BYTES) {
			mail = 'too_big';
			return;
		}
		mail = 'sending';
		try {
			const response = await fetch(`${ENDPOINT}/email`, {
				method: 'POST',
				headers: {
					'content-type': 'application/zip',
					'x-archive-email': email,
					'x-archive-slug': start.slug,
					'x-archive-pass': start.pass,
					'x-archive-filename': file,
					'x-archive-name': encodeURIComponent(start.pub.name),
					'x-archive-posts': String(start.posts.length),
					'x-archive-bodies': String(bodies.size)
				},
				body: bytes as BodyInit
			});
			mail = response.ok ? 'sent' : 'failed';
		} catch {
			mail = 'failed';
		}
	}

	const NOTE_COPY: Record<string, (values: { missing: number }) => string> = {
		feed: () => t.noteFeed,
		truncated: () => t.noteTruncated,
		missing: ({ missing }) => fill(t.noteMissing, { missing }),
		paid: () => t.notePaid,
		imported: () => t.noteImported
	};

	function handle(event: SubmitEvent) {
		event.preventDefault();
		// Sent from the ink close at the foot of the page, the work shows in the hero
		// at the top (the count in its button, the analysis under it): take the
		// reader there, or they press a button and watch the page empty out.
		const fromClose = (event.currentTarget as HTMLElement).closest('.poster-close');
		run();
		if (fromClose) window.scrollTo({ top: 0 });
	}

	function restart() {
		url = '';
		email = '';
		done = null;
		mail = '';
		if (saveHref) URL.revokeObjectURL(saveHref);
		saveHref = '';
		error = '';
		notice = '';
		stopAsked = false;
		session = null;
		findings = null;
		queue = [];
		bodies = new Map();
		spacing = SPACING_START_MS;
		fetched = 0;
		attempted = 0;
		asked = 0;
		target = 0;
		phase = 'form';
	}
</script>

<PageMeta
	title="Descarga el archivo de cualquier newsletter de Substack — Damian Soto"
	description="Pega la dirección de una newsletter: te digo qué posts le funcionaron por encima de lo normal y te llevas su archivo entero en markdown."
/>

<!-- THE FORM, drawn twice — in the mango hero and in the ink close, the home's
     two asks. Both bind the same `url` and `email` and submit to the same `run`,
     so there is one state and two doors to it. One ink frame for both fields and
     the button, the same frame as every form on the site; the labels stay real
     <label>s, visually hidden: the headline and the note already say what each
     field wants. -->
{#snippet archiveForm()}
	<form onsubmit={handle} class="frame frame-stack">
		<label class="contents">
			<span class="sr-only">{t.urlLabel}</span>
			<input
				type="text"
				bind:value={url}
				placeholder={t.urlPlaceholder}
				inputmode="url"
				autocomplete="url"
				required
				disabled={working}
				class="frame-field"
			/>
		</label>
		<label class="contents">
			<span class="sr-only">{t.emailLabel}</span>
			<input
				type="email"
				bind:value={email}
				placeholder={t.emailPlaceholder}
				inputmode="email"
				autocomplete="email"
				required
				disabled={working}
				class="frame-field"
			/>
		</label>
		<!-- El botón ES el progreso: girando mientras trabaja y diciendo por dónde
		     va. `aria-live` en el texto porque un botón deshabilitado que cambia de
		     etiqueta no se anuncia solo. -->
		<!-- `working`, not `working || !ready`: this landed greyed out, the one
		     action on the page reading as broken before anybody touched it, and a
		     disabled button is the one control that cannot say why. Both fields
		     are `required`, so the browser blocks an empty submit itself and names
		     the field it wants. `start()` still returns early on `!ready`. -->
		<button type="submit" disabled={working} class="frame-button is-subscribe">
			{#if working}
				<span class="loading loading-spinner loading-sm" aria-hidden="true"></span>
			{/if}
			<span aria-live="polite">{buttonLabel}</span>
		</button>
	</form>
{/snippet}

<!--
	THE FIRST VIEWPORT is the home's: the mango field, the headline at poster size,
	and the ask. It is also where the tool WORKS — the form stays with its fields
	disabled and the count inside the button, and the two states with nothing left
	to ask for (the cap, the end) take the form's place on the same field.

	BAJAR NO ES OTRA PANTALLA: es el mismo formulario con el botón girando. Hubo una
	caja aparte con barra de progreso y se fue — la barra solo se movía cuando volvía
	una tanda, así que pasaba diecisiete segundos quieta y parecía colgada.
-->
<section class="poster-hero" aria-labelledby="archive-title">
	<div class="wide">
		<h1 id="archive-title" class="poster-title tool-title">
			Descarga el archivo de una newsletter de Substack.
		</h1>
		{#if showForm}
			<p class="poster-lead">
				Qué le funcionó de verdad, el índice de todo lo que ha publicado y sus posts en markdown, en
				un zip.
			</p>
		{/if}

		{#if error}<p class="hero-error" role="alert">{error}</p>{/if}

		{#if showForm}
			{@render archiveForm()}
			{#if phase === 'reading' || phase === 'paused'}
				<p class="hero-status" aria-live="polite">
					{#if stopAsked}
						{t.stopping}
					{:else if phase === 'paused' && countdown > 0}
						{notice
							? fill(t.retryNote, { seconds: countdown })
							: fill(t.pausedNote, { seconds: countdown })}
					{:else if minutesLeft <= 1}
						{t.etaSoon}
					{:else}
						{fill(t.eta, { minutes: minutesLeft })}
					{/if}
				</p>
			{/if}
			<p class="poster-note">{@html working ? bold(t.progressNote) : t.priceNote}</p>
			{#if (phase === 'reading' || phase === 'paused') && !stopAsked}
				<button type="button" class="hero-stop" onclick={() => (stopAsked = true)}>
					{t.stop}
				</button>
			{/if}
		{:else if phase === 'atCap'}
			<!-- Stopped at `BODY_CAP` with posts left. Both answers are reasonable and
			     only one of them is the visitor's, so it asks instead of deciding. -->
			<article class="box border-ink">
				<p class="box-title">{fill(t.capTitle, { done: fetched })}</p>
				<p class="body-text mt-2">
					{fill(t.capBody, {
						range: capRange,
						total: asked,
						rest: missing,
						minutes: minutesPhrase(missing)
					})}
				</p>
				<div class="mt-5 flex flex-wrap gap-3">
					<button type="button" class="btn btn-primary btn-lg" onclick={() => finish('cap')}>
						{fill(t.capDownload, { done: fetched })}
					</button>
					<button type="button" class="btn btn-lg" onclick={continueAll}>
						{fill(t.capContinue, { rest: missing })}
					</button>
				</div>
				<p class="muted mt-4">{t.capWhy}</p>
			</article>
		{:else if done}
			<div class="box border-ink">
				<p class="box-title">{t.doneTitle}</p>
				<p class="body-text mt-2">
					{done.bodies === done.asked
						? fill(t.doneBody, { file: done.file, posts: done.posts, bodies: done.bodies })
						: fill(t.donePartial, {
								file: done.file,
								bodies: done.bodies,
								asked: done.asked,
								posts: done.posts
							})}
				</p>
				<!-- El zip vive solo en esta pestaña, y el click automático de `finish` puede
				     haberse perdido (ver `saveHref`). Este botón es la misma descarga con un
				     gesto de verdad detrás. -->
				{#if saveHref}
					<p class="mt-5">
						<a class="btn btn-primary btn-lg" href={saveHref} download={done.file}>{t.doneSave}</a>
					</p>
				{/if}
				<p class="muted mt-3">{t.doneNoAsk}</p>
				{#if mail}
					<p class="muted mt-2">
						{#if mail === 'sending'}{t.mailSending}
						{:else if mail === 'sent'}{t.mailSent}
						{:else if mail === 'too_big'}{t.mailTooBig}
						{:else}{t.mailFailed}{/if}
					</p>
				{/if}

				{#if done.notes.length}
					<div class="mt-5 border-t border-line pt-4">
						<p class="box-title">{t.doneNotes}</p>
						<ul class="mt-2 space-y-2">
							{#each done.notes as code (code)}
								<li class="muted">{NOTE_COPY[code]({ missing: done.asked - done.bodies })}</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</section>

<!-- The visitor's own analysis, as soon as the index is in: a band like the
     home's, drawn by the same component as the example below the form. -->
{#if findings && phase !== 'form'}
	<section class="band" aria-labelledby="findings-title">
		<div class="wide">
			<div class="grid-12 band-head">
				<MarkedTitle
					id="findings-title"
					class="band-title"
					marked={{ title: `${ANALYSIS_COPY.title}.`, mark: 'funcionó' }}
				/>
				<p class="band-intro">{fill(t.findingsIntro, { name: findings.name })}</p>
			</div>
			<ArchiveFindings analysis={findings.analysis} origin={findings.origin} />
		</div>
	</section>
{/if}

<!-- Lo siguiente que hacer con lo que acaba de bajar. Cervantes lee una newsletter
     entera para aprender a escribir como ella, y lo que come es exactamente esto:
     posts en markdown. -->
{#if done}
	<section class="band band-sheet" aria-labelledby="next-title">
		<div class="wide">
			<div class="grid-12 band-head">
				<MarkedTitle
					id="next-title"
					class="band-title"
					marked={{ title: t.cervantesTitle, mark: 'el texto' }}
				/>
				<div class="band-intro">
					<p>{t.cervantesBody}</p>
					<a class="issues-all" href="/recursos/cervantes">{t.cervantesLink} <Arrow /></a>
				</div>
			</div>
			<p class="muted">{t.ownership}</p>
			<button type="button" class="link-quiet mt-3" onclick={restart}>{t.restart}</button>
		</div>
	</section>
{/if}

<!-- The case for whoever arrived cold, under the hero and only before anything has
     been asked: once a download starts, its own analysis is the pitch. The example
     is my own newsletter run through the same code (see `EXAMPLE`). Then the ink
     close asks again, with the same form. -->
{#if phase === 'form'}
	<ToolPitch pitch={PITCH}>
		{#snippet example()}<ArchiveFindings analysis={EXAMPLE.analysis} origin={EXAMPLE.origin} />{/snippet}
	</ToolPitch>

	<section class="poster-close on-ink" aria-labelledby="archive-close">
		<div class="wide">
			<MarkedTitle id="archive-close" marked={PITCH.close} />
			<p>{PITCH.close.text}</p>
			{@render archiveForm()}
			<p class="poster-note">{t.priceNote}</p>
		</div>
	</section>
{/if}
