<script lang="ts">
	import PageMeta from '$lib/components/PageMeta.svelte';
	import TextareaForm from '$lib/components/TextareaForm.svelte';
	import { postTool, revealResult } from '$lib/tools/client';
	import { FORMATS, TEXT_MAX, TEXT_MIN, type SceneFormat } from '$lib/tools/scene/design';

	type Photo = {
		url: string;
		width: number;
		height: number;
		color: string;
		alt: string;
		page: string;
		photographer: string;
		photographerUrl: string;
	};
	type Design = {
		direction: string;
		idea: string;
		token: string;
		/** The design as the browser draws it, letters already outlined (`browserSvg`). */
		svg: string;
		photo: Photo;
	};
	/** One ask: two designs side by side, from the same reading and candidate photos. */
	type Scene = {
		story: string;
		image: string;
		format: SceneFormat;
		photos: Photo[];
		designs: Design[];
	};

	const t = {
		placeholder: 'Pega la frase. Por ejemplo: El miedo a publicar se cura publicando.',
		button: 'Diseñar la imagen',
		working: 'Leyendo, buscando fotos y diseñando dos versiones...',
		redesigning: 'Diseñando otras dos...',
		fieldLabel: 'Tu texto',
		again: 'Otras dos',
		download: 'Descargar',
		copy: 'Copiar',
		copying: 'Copiando...',
		copied: 'Copiada',
		copyFailed: 'Tu navegador no deja copiar imágenes. Descárgala.',
		restart: 'Probar con otro texto',
		errorLength: `Necesito entre ${TEXT_MIN} y ${TEXT_MAX} caracteres: una frase o dos, no un párrafo.`,
		errorNoPhotos: 'No he encontrado una foto que le haga justicia. Prueba a decirlo de otra forma.',
		errorPhotosUnavailable: 'El banco de fotos no responde ahora mismo. Inténtalo en un momento.',
		errorRateLimit: 'Has diseñado unas cuantas ya. Espera un rato y vuelve.',
		errorGeneric: 'Algo ha fallado por mi parte. Inténtalo otra vez.',
		errorOffline: 'No se pudo conectar. Revisa tu conexión.'
	};

	/**
	 * The wall's posters. EVERY ONE IS A REAL OUTPUT OF THIS TOOL, made through
	 * the endpoint from the sentence beside it and saved as it came out (provenance
	 * embedded in each file). Example sentences, not anybody's claims. Replace them
	 * by asking the tool again, never by drawing one.
	 */
	const WALL: { src: string; text: string }[] = [
		{ src: '/scene-wall/lista.webp', text: 'Tu lista no es tu audiencia hasta que alguien te contesta.' },
		{ src: '/scene-wall/cliente-llave.webp', text: 'Nadie te avisa de que el primer cliente llega por alguien que te debía un favor.' },
		{ src: '/scene-wall/cobrar.webp', text: 'Cobrar poco no te hace accesible: te hace invisible.' },
		{ src: '/scene-wall/mide-rojo.webp', text: 'Lo que no se mide no mejora, pero lo que solo se mide tampoco.' },
		{ src: '/scene-wall/miedo.webp', text: 'El miedo a publicar se cura publicando.' },
		{ src: '/scene-wall/mitad.webp', text: 'La mitad de mi semana es contestar correos que nadie debería escribir.' },
		{ src: '/scene-wall/cuarenta.webp', text: 'Escribí cuarenta newsletters antes de que alguien me respondiera.' },
		{ src: '/scene-wall/cliente.webp', text: 'Nadie te avisa de que el primer cliente llega por alguien que te debía un favor.' },
		{ src: '/scene-wall/mide-cinta.webp', text: 'Lo que no se mide no mejora, pero lo que solo se mide tampoco.' }
	];
	/** How many go in the strip above the band; the rest go under it. */
	const TOP = 4;

	let busy = $state(false);
	let error = $state('');
	let text = $state('');
	let scene = $state<Scene | null>(null);
	/** Two more designs of the same photos are on their way; the old ones stay on screen. */
	let redesigning = $state(false);
	/** Which design the copy state belongs to, by its token. */
	let copyState = $state<{ token: string; state: 'copying' | 'copied' | 'failed' } | null>(null);

	const pngUrl = (design: Design) => `/tool/scene/image.png?d=${design.token}`;

	async function compose() {
		busy = true;
		error = '';
		try {
			scene = await postTool<Scene>('/tool/scene', { text }, t);
			copyState = null;
			await revealResult();
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			busy = false;
		}
	}

	/** Same photos, two new designs in two directions not yet on screen. */
	async function redesign() {
		if (!scene || redesigning) return;
		redesigning = true;
		error = '';
		try {
			scene = await postTool<Scene>(
				'/tool/scene',
				{
					text,
					photos: scene.photos,
					story: scene.story,
					image: scene.image,
					directions: scene.designs.map((design) => design.direction),
					previous: scene.designs.map((design) => design.idea)
				},
				t
			);
			copyState = null;
		} catch (caught) {
			error = caught instanceof Error ? caught.message : t.errorOffline;
		} finally {
			redesigning = false;
		}
	}

	/**
	 * The screen shows the SVG; the PNG is only made now, on the server, and that
	 * takes a second or two. The clipboard wants the bytes inside the click's own
	 * gesture, and handing `ClipboardItem` a promise is what keeps it alive.
	 */
	async function copyImage(design: Design) {
		copyState = { token: design.token, state: 'copying' };
		try {
			const blob = fetch(pngUrl(design)).then((response) => {
				if (!response.ok) throw new Error('render_failed');
				return response.blob();
			});
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
			copyState = { token: design.token, state: 'copied' };
		} catch {
			copyState = { token: design.token, state: 'failed' };
		}
	}

	function restart() {
		scene = null;
		error = '';
		text = '';
		copyState = null;
	}
</script>

<PageMeta
	title="Convierte un texto en una imagen con foto — Damian Soto"
	description="Pega una frase. Leo de qué va, le busco una foto con fuerza y diseño la imagen mirándola, no con una plantilla."
/>

{#if !scene}
	<!-- THE WALL. The tool's own posters, pasted edge to edge like a street hoarding,
	     and one mango band across them with the only thing to do. Every poster is a
	     real output of this tool (`WALL`), never a mock-up: the wall is the proof. -->
	<section class="wall" aria-labelledby="scene-title">
		<div class="wall-strip is-top">
			{#each WALL.slice(0, TOP) as poster, index (poster.src)}
				<img
					src={poster.src}
					alt="Ejemplo hecho con esta herramienta: «{poster.text}»"
					width="720"
					height="900"
					loading={index < 3 ? 'eager' : 'lazy'}
					decoding="async"
				/>
			{/each}
		</div>

		<div class="wall-band">
			<h1 id="scene-title" class="wall-title">Convierte tu frase en una imagen.</h1>
			<p class="wall-lead">
				Le busco una foto y diseño la imagen. Sin plantillas.
			</p>
			{#if error}<p class="wall-error" role="alert">{error}</p>{/if}
			<div class="wall-form">
				<TextareaForm
					bind:value={text}
					placeholder={t.placeholder}
					label={t.button}
					busyLabel={t.working}
					{busy}
					minLength={TEXT_MIN}
					maxLength={TEXT_MAX}
					rows={2}
					inset
					fieldLabel={t.fieldLabel}
					onsubmit={compose}
				/>
			</div>
		</div>

		<div class="wall-strip is-bottom">
			{#each WALL.slice(TOP) as poster (poster.src)}
				<img
					src={poster.src}
					alt="Ejemplo hecho con esta herramienta: «{poster.text}»"
					width="720"
					height="900"
					loading="lazy"
					decoding="async"
				/>
			{/each}
		</div>
	</section>
{:else}
	{@const size = FORMATS[scene.format]}
	<section id="resultado" class="scene" aria-busy={redesigning}>
		<!-- One row: leave on the left, ask again on the right. It is exactly as wide
		     as the two images under it, so every edge on the screen lines up. -->
		<div class="scene-bar">
			<button type="button" class="link-quiet" onclick={restart}>← {t.restart}</button>
			<button type="button" class="scene-btn" disabled={redesigning} onclick={redesign}>
				{redesigning ? t.redesigning : t.again}
			</button>
		</div>
		{#if error}<p class="text-sm text-error">{error}</p>{/if}

		<!-- Two designs, each with what takes it right under it. Each is SVG, drawn by
		     the browser: nothing is rendered until it is downloaded or copied. It is the
		     server's own output, cleaned by `cleanSvg` and signed, with no script,
		     style, handler or outside link left in it. -->
		<div class="scene-pair">
			{#each scene.designs as design (design.token)}
				{@const copying = copyState?.token === design.token ? copyState.state : ''}
				<figure class="scene-one">
					<div
						class="scene-stage"
						class:is-waiting={redesigning}
						style="aspect-ratio:{size.width}/{size.height};background:{design.photo.color}"
					>
						{@html design.svg}
					</div>
					<div class="scene-take">
						<button
							type="button"
							class="scene-btn"
							onclick={() => copyImage(design)}
							disabled={copying === 'copying'}
						>
							{copying === 'copying' ? t.copying : copying === 'copied' ? t.copied : t.copy}
						</button>
						<a class="scene-btn is-primary" href="{pngUrl(design)}&dl=1" download="imagen.png"
							>{t.download}</a
						>
					</div>
					{#if copying === 'failed'}<p class="muted">{t.copyFailed}</p>{/if}
				</figure>
			{/each}
		</div>
	</section>
{/if}

<style>
	/*
	 * THE WALL leaves the reading column completely: full width, and the whole
	 * height under the site header. The negative margins undo `.page-column`'s
	 * padding (same clamps as in app.css), so the posters touch the header and the
	 * footer the way a hoarding touches the pavement.
	 *
	 * Three rows: a strip of posters, the band, another strip. The strips share
	 * what the band leaves and cut each poster where their track ends, so the
	 * band is in the first viewport at every size and the field with it.
	 */
	.wall {
		/* The site header's height, measured: 77px at 16px root, phone and desktop. */
		--head: 4.8rem;
		display: grid;
		grid-template-rows: minmax(3rem, 1fr) auto minmax(3rem, 1fr);
		width: 100vw;
		/* Exactly the screen under the header; taller only when the band itself
		   needs it (a phone on its side). The strips add nothing to that height:
		   see `contain` below. */
		height: calc(100svh - var(--head));
		min-height: min-content;
		margin-inline: calc(50% - 50vw);
		margin-top: calc(-1 * clamp(2.5rem, 7vw, 5rem));
		margin-bottom: calc(-1 * clamp(3rem, 8vw, 5rem));
		background: var(--color-ink);
	}
	/* `contain: size`: a strip is as tall as its track and no taller, whatever the
	   posters measure. Without it a 25vw poster (450px at 1440) made the top strip
	   450px and pushed the field under the fold. */
	.wall-strip {
		display: flex;
		overflow: hidden;
		contain: size;
	}
	/* Both strips show the top of each poster, where its reading starts: the top
	   strip is cut by the band, the bottom one by the screen. Showing the top
	   strip's ends instead left a row of last words («te contesta.», «un favor.»). */
	.wall-strip {
		align-items: flex-start;
	}
	/* A poster is pasted, not framed: no border, no gap, no shadow. Each strip has
	   its own width so the seams of one never line up with the other's. */
	.wall-strip img {
		display: block;
		flex: none;
		width: 25vw;
		height: auto;
		aspect-ratio: 4 / 5;
		object-fit: cover;
	}
	.wall-strip.is-bottom img {
		width: 20vw;
	}
	@media (max-width: 720px) {
		.wall-strip img {
			width: 40vw;
		}
		.wall-strip.is-bottom img {
			width: 34vw;
		}
	}

	/* The band: one flat field of mango, full width, everything centred on it. */
	.wall-band {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: clamp(1.75rem, min(4vw, 5svh), 3.5rem) 1.25rem clamp(1.5rem, min(3.5vw, 4svh), 3rem);
		background: var(--color-signal);
		color: var(--color-ink);
		text-align: center;
	}
	/* The tool headline's size (DESIGN.md `headline`), on the band. No marked
	   phrase: a mango marker on a mango field is invisible, so the band itself is
	   the emphasis. */
	.wall-title {
		max-width: 21ch;
		font-size: clamp(2.5rem, min(5.6vw, 8svh), 4.6rem);
		font-weight: 900;
		line-height: 0.92;
		letter-spacing: -0.04em;
		text-wrap: balance;
		overflow-wrap: anywhere;
	}
	.wall-lead {
		margin-top: clamp(0.75rem, 2svh, 1.25rem);
		max-width: 34rem;
		font-size: clamp(1.15rem, 2.4vw, 1.4rem);
		font-weight: 500;
		line-height: 1.32;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}
	.wall-form {
		width: min(100%, 44rem);
		margin-top: clamp(1rem, 2.6svh, 1.75rem);
		text-align: left;
	}
	/* Ink on mango: a grey or the error orange on this field is a smudge (ink is 11.28:1 here). */
	.wall-error {
		margin-top: 1rem;
		font-weight: 700;
	}

	/*
	 * THE RESULT LEAVES THE READING COLUMN. Two 4:5 images in 46rem came out about
	 * 22rem wide each: a poster the size of a thumbnail. So the result is sized
	 * from the screen, not the column:
	 *
	 * - `--room` is the width there is: the viewport minus a margin, capped.
	 * - `--col`, one image's width, is the smaller of half that room and what fits
	 *   the HEIGHT: 4:5 at the screen's height less the header, the bar and the
	 *   buttons. An image taller than the screen can't be seen whole.
	 * - The section is exactly two columns and a gap wide and centred on the
	 *   column it lives in, so the bar, the images and their buttons share edges.
	 */
	.scene {
		--gap: 1.5rem;
		--room: min(84rem, calc(100vw - 2.5rem));
		--col: min(calc((var(--room) - var(--gap)) / 2), max(17rem, calc((100svh - 15rem) * 0.8)));
		--wide: calc(var(--col) * 2 + var(--gap));
		display: grid;
		gap: 1.25rem;
		width: var(--wide);
		margin-inline: calc(50% - var(--wide) / 2);
	}
	@media (max-width: 720px) {
		.scene {
			--col: var(--room);
			--wide: var(--room);
		}
	}

	.scene-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 1rem;
		border-bottom: 1px solid var(--color-ink);
	}

	/* Two designs side by side; one above the other on a phone. */
	.scene-pair {
		display: grid;
		grid-template-columns: repeat(2, var(--col));
		gap: var(--gap);
		align-items: start;
	}
	@media (max-width: 720px) {
		.scene-pair {
			grid-template-columns: var(--col);
			gap: 2.5rem;
		}
	}
	.scene-one {
		display: grid;
		gap: 0.75rem;
		margin: 0;
	}
	/* Copy and download share the image's width: one control, two halves. */
	.scene-take {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.scene-take > :global(* + *) {
		margin-left: -1px;
	}

	.scene-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		padding: 0 1.1rem;
		border: 1px solid var(--color-ink);
		background: transparent;
		color: var(--color-ink);
		font-size: 1.125rem;
		font-weight: 700;
		line-height: 1;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
	}
	.scene-btn:hover {
		background: color-mix(in srgb, var(--color-ink) 8%, transparent);
	}
	/* The one action the page exists for. Ink, like every primary on the site. */
	.scene-btn.is-primary {
		background: var(--color-ink);
		color: var(--color-paper);
	}
	.scene-btn.is-primary:hover {
		background: var(--color-signal-deep);
	}

	.scene-stage {
		width: 100%;
	}
	.scene-stage :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	/* While a new design is on its way, the old one dims. */
	.scene-stage.is-waiting :global(svg) {
		opacity: 0.45;
	}
	.scene-btn:disabled {
		cursor: progress;
		opacity: 0.5;
	}
</style>
