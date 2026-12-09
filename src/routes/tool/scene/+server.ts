import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { askJson } from '$lib/server/openai';
import { overLimit } from '$lib/server/rate-limit';
import { PexelsError, searchPhotos, type PexelsPhoto } from '$lib/server/pexels';
import {
	browserSvg,
	measureLine,
	photoDataUri,
	photoFileUrl,
	plainSvg,
	renderScene,
	sealDesign
} from '$lib/server/scene-render';
import {
	FORMATS,
	PEXELS_PHOTO,
	TEXT_MAX,
	TEXT_MIN,
	cleanSvg,
	keepsText,
	svgProblems,
	textLines,
	wordLines,
	type Candidate,
	type SceneFormat
} from '$lib/tools/scene/design';
import {
	composeInput,
	composePrompt,
	composeSchema,
	designInput,
	designPrompt,
	designSchema,
	isDirection,
	pickDirections,
	reviewInput,
	reviewPrompt,
	reviewSchema,
	type ComposeAnswer,
	type DesignAnswer,
	type Direction,
	type ReviewAnswer
} from '$lib/tools/scene/prompt';

/**
 * A text in, a designed image out.
 *
 * 1. READ (text only): the story under the text, the picture that tells it
 *    sideways, ONE search for it. The canvas is always 4:5 (`SCENE_FORMAT`).
 * 2. SEARCH Pexels once and keep the first six. It was three searches of three;
 *    Damian asked for one (8 December 2026), for time.
 * 3. DESIGN, LOOKING AT THE PHOTOS: the model chooses one and draws the whole
 *    piece as SVG (`design.ts` says why SVG and not a schema of boxes).
 * 4. LOOK AT IT, when `svgProblems` measures something wrong (words, text on
 *    text, a line off the canvas, type too small): the SVG is rendered and shown
 *    back to the model with those problems, and it redraws it — a designer
 *    looking at the proof. The redrawn one is kept when its words are right;
 *    failing that the first one; failing both, `plainSvg`: wrong words are
 *    never drawn.
 *
 * No PNG is made here. The answer carries the design twice: as an SVG the page
 * puts on screen (`browserSvg`: letters already outlined, so it is the same
 * drawing the PNG is made from), and sealed into a token for
 * `image.png?d=<token>`, which only runs when somebody downloads or copies it.
 *
 * A REDESIGN («otras dos») sends the photos it already has
 * and skips steps 1 and 2: same picture, a new design for it.
 *
 * NO EMAIL GATE. There is no second half to hold back.
 */

/**
 * The models, chosen for the job (Damian, 7 December 2026: study the current
 * catalogue and fit the model to the function).
 *
 * READING is text in, four short fields out: `gpt-6-luna`, measured against
 * `gpt-5.4-mini` on three texts, asked Pexels for stranger, more concrete
 * things («newspaper vending machine» against «crumpled newspaper»).
 *
 * DESIGNING needs eyes and judgement: `gpt-6.2-sol`. MEASURED on the SVG
 * prototype, 8 December 2026, two texts, every PNG looked at:
 *
 *   - sol at `effort: low`: 11 s, but 842 output tokens and a timid design —
 *     a good idea (the photo as a card throwing a shadow) drawn as a block of
 *     text in one size. Low was right for the box schema; it is not for this.
 *   - sol at `medium`: 24–29 s. Real ideas: a red thread running out of the
 *     photo and round the last line, a 400 set on a burning envelope.
 *   - `gpt-6.2-astra` at low and medium: 43–47 s, about four times the price,
 *     no better (a lure hooking a card; a glove sunk into a black ground).
 *
 * MEASURED AGAIN, same day, with the full brief (craft, composition and
 * movement, supporting elements) and through the whole endpoint, three texts
 * each: `medium` 55–66 s an image (design 36–51 s), `low` 20–49 s, and the
 * low designs were not timid any more — a tag hung on a thread, a 400 with
 * the mailboxes showing through it, a mannequin taped shut. What made the
 * first low design timid was the thin prompt, not the effort.
 *
 * BACK TO `medium`, same day, once two designs ran side by side. At `low` the
 * effort varied: some designs were drawn in 8–12 s as 1.1–1.7k characters of
 * SVG, the minimum, and Damian called the pair he got «una mierda». The two
 * run in parallel, so `medium` costs the wait of one medium design, not two.
 *
 * THE LOOK AT ITS OWN RENDER runs at `low` and only when there are measured
 * problems: it adjusts what it sees, it does not start over.
 */
const READ_MODEL = 'gpt-6-luna';
const DESIGN_MODEL = 'gpt-6.2-sol';
const DESIGN_EFFORT = 'medium' as const;
const REVIEW_EFFORT = 'low' as const;
/**
 * ONE search, the first few photos of it (Damian, 8 December 2026: «está muy
 * lento, haz una sola búsqueda»). Three searches of three each were nine
 * photos for the designer to look at; six from one search is a choice that
 * still leaves room to choose.
 */
const CANDIDATES = 6;
/** What the designer is shown: enough to judge composition, cheap at `detail: low`. */
const PREVIEW_WIDTH = 640;

const preview = (photo: Candidate) =>
	`${photo.url}?auto=compress&cs=tinysrgb&w=${PREVIEW_WIDTH}`;

async function candidates(query: string, format: SceneFormat): Promise<PexelsPhoto[]> {
	const photos = await searchPhotos(query, FORMATS[format].orientation, CANDIDATES);
	return photos.slice(0, CANDIDATES);
}

type PhotoInfo = Candidate & {
	alt: string;
	page: string;
	photographer: string;
	photographerUrl: string;
};

const short = (value: unknown, max: number) =>
	typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** The photo a redesign sends back. It is only ever drawn, and only from Pexels. */
function readPhotoInfo(raw: unknown): PhotoInfo | null {
	const photo = (raw ?? {}) as Record<string, unknown>;
	const url = short(photo.url, 300);
	if (!PEXELS_PHOTO.test(url)) return null;
	const width = Number(photo.width);
	const height = Number(photo.height);
	if (!(width > 0 && height > 0)) return null;
	return {
		url,
		width,
		height,
		color: /^#[0-9a-f]{6}$/i.test(short(photo.color, 7)) ? short(photo.color, 7) : '#161514',
		alt: short(photo.alt, 300),
		page: /^https:\/\/www\.pexels\.com\//.test(short(photo.page, 300)) ? short(photo.page, 300) : '',
		photographer: short(photo.photographer, 80),
		photographerUrl: /^https:\/\/www\.pexels\.com\//.test(short(photo.photographerUrl, 300))
			? short(photo.photographerUrl, 300)
			: ''
	};
}

const toInfo = (photo: PexelsPhoto): PhotoInfo => ({
	url: photo.original.split('?')[0],
	width: photo.width,
	height: photo.height,
	color: photo.color,
	alt: photo.alt,
	page: photo.page,
	photographer: photo.photographer,
	photographerUrl: photo.photographerUrl
});

/** What one design turned into: what the page shows and what the PNG route opens. */
type Made = {
	direction: Direction;
	idea: string;
	token: string;
	svg: string;
	photo: PhotoInfo;
	log: Record<string, unknown>;
};

/**
 * One design, start to finish: draw it in its direction, measure it, look at it
 * again only when something measurable is wrong, and keep the first version
 * whose words are right and that fits in an address.
 */
async function design(
	text: string,
	format: SceneFormat,
	base: string,
	photos: PhotoInfo[],
	direction: Direction
): Promise<Made> {
	const started = Date.now();
	const shown = photos.map((photo) => ({ url: preview(photo), detail: 'low' as const }));
	const first = await askJson<DesignAnswer>({
		model: DESIGN_MODEL,
		instructions: designPrompt(direction),
		input: base,
		images: shown,
		schema: designSchema(),
		// A reasoning model spends output tokens before it writes, and an SVG is
		// a long answer: a cut-off one is no design at all.
		maxOutputTokens: 20000,
		effort: DESIGN_EFFORT,
		tag: `tool/scene design ${direction}`
	});
	if (!first) throw new Error('openai_failed');
	const photo = photos[Math.min(Math.max(Math.round(first.foto) - 1, 0), photos.length - 1)];
	const designed = Date.now();

	const draft = cleanSvg(first.svg, format);
	const photoSrc = await photoDataUri(photoFileUrl(photo.url));
	const firstProblems = draft ? svgProblems(draft, text, format, measureLine) : ['no_svg'];

	// The look at the proof, ONLY WHEN SOMETHING IS MEASURABLY WRONG (Damian,
	// 8 December 2026, choosing time over a second look at every design: it
	// cost 13–34 s an image). A design with no problems goes out as drawn.
	let review: ReviewAnswer | null = null;
	if (draft && firstProblems.length) {
		const proof = await renderScene(draft, format, photoSrc, 720);
		review = await askJson<ReviewAnswer>({
			model: DESIGN_MODEL,
			instructions: reviewPrompt(direction),
			input: reviewInput(base, { ...first, foto: 1, svg: draft }, firstProblems),
			images: [
				{ url: preview(photo), detail: 'low' as const },
				{ url: `data:image/png;base64,${Buffer.from(proof).toString('base64')}`, detail: 'high' as const }
			],
			schema: reviewSchema(),
			maxOutputTokens: 20000,
			effort: REVIEW_EFFORT,
			tag: `tool/scene review ${direction}`
		});
	}
	const redrawn = review ? cleanSvg(review.svg, format) : null;

	// Wrong words are never drawn, however good the rest of the design is.
	const faithful = (svg: string | null): svg is string =>
		!!svg && keepsText(text, wordLines(textLines(svg)).map((line) => line.content));
	// The first one that has the words right AND fits in an address.
	const choices = [
		{ kept: 'review', svg: redrawn, idea: review?.idea ?? first.idea },
		{ kept: 'first', svg: draft, idea: first.idea },
		{ kept: 'plain', svg: plainSvg(text, format), idea: first.idea }
	];
	for (const choice of choices) {
		if (choice.kept !== 'plain' && !faithful(choice.svg)) continue;
		const token = choice.svg ? sealDesign({ format, photo: photo.url, svg: choice.svg }) : null;
		if (!token) continue;
		const svg = choice.svg!;
		return {
			direction,
			idea: choice.idea,
			token,
			svg: browserSvg(svg, format, photo.url, text),
			photo,
			log: {
				direction,
				photo: photo.alt,
				idea: choice.idea,
				critique: review?.critica?.slice(0, 300),
				problems: firstProblems.map((problem) => problem.slice(0, 90)),
				left: choice.kept === 'plain' ? -1 : svgProblems(svg, text, format, measureLine).length,
				kept: choice.kept,
				svgChars: svg.length,
				tokenChars: token.length,
				designMs: designed - started,
				reviewMs: Date.now() - designed
			}
		};
	}
	throw new Error('seal_failed');
}

/**
 * TWO DESIGNS PER ASK, side by side, each in its own direction (Damian,
 * 8 December 2026: «cada generación de imágenes muestra dos diseños»). They
 * share the reading and the candidate photos and run at the same time, so the
 * wait is about one design's; the cost in model calls is two.
 */
const PER_ASK = 2;

/**
 * ONE CANVAS, 4:5 (Damian, 8 December 2026: the format picker is gone). It is
 * the tallest shape the LinkedIn and Instagram feeds show uncropped on a phone,
 * and the one the reading step already chose for most texts when it chose. A
 * format change was a whole new design of a minute, which read as a resize that
 * took a minute. `FORMATS` keeps the others for the day one comes back.
 */
const SCENE_FORMAT: SceneFormat = 'vertical';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	let body: Record<string, unknown>;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const text = typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim() : '';
	if (text.length < TEXT_MIN || text.length > TEXT_MAX) {
		return json({ error: 'text_length' }, { status: 400 });
	}
	// A redesign sends back the candidate photos it was given: same photos, new designs.
	const sent = Array.isArray(body.photos) ? body.photos.slice(0, CANDIDATES).map(readPhotoInfo) : null;
	if (sent && (!sent.length || sent.some((photo) => !photo))) {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const again = sent as PhotoInfo[] | null;
	if (overLimit('sceneDesign', getClientAddress())) {
		return json({ error: 'rate_limit' }, { status: 429 });
	}

	const started = Date.now();
	try {
		const format = SCENE_FORMAT;
		let reading: Pick<ComposeAnswer, 'historia' | 'imagen'>;
		let photos: PhotoInfo[];
		let query = '';

		if (again) {
			reading = { historia: short(body.story, 400), imagen: short(body.image, 400) };
			photos = again;
		} else {
			const answer = await askJson<ComposeAnswer>({
				model: READ_MODEL,
				instructions: composePrompt(),
				input: composeInput(text),
				schema: composeSchema(),
				maxOutputTokens: 2000,
				tag: 'tool/scene read'
			});
			if (!answer) throw new Error('openai_failed');
			reading = answer;
			query = answer.busqueda.trim();
			photos = query ? (await candidates(query, format)).map(toInfo) : [];
			if (!photos.length) return json({ error: 'no_photos' }, { status: 422 });
		}
		const read = Date.now();

		// «Otras dos»: two directions not on screen, and the model is told what was there.
		const shownBefore = again && Array.isArray(body.directions) ? body.directions.filter(isDirection) : [];
		const directions = pickDirections(shownBefore, false, PER_ASK);
		const previous = again && Array.isArray(body.previous)
			? body.previous.map((idea) => short(idea, 300)).filter(Boolean).join(' / ')
			: '';
		const base = designInput(text, reading, format, photos, previous);

		// One design failing does not sink the other: the page shows what came out.
		const settled = await Promise.allSettled(
			directions.map((direction) => design(text, format, base, photos, direction))
		);
		const designs = settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
		for (const result of settled) {
			if (result.status === 'rejected') console.error('[tool/scene] a design failed:', result.reason);
		}
		if (!designs.length) throw (settled[0] as PromiseRejectedResult).reason;

		// The one line per ask worth reading back: what was searched, what each
		// design said it was doing, and what it cost in time.
		console.log(
			JSON.stringify({
				tool: 'scene',
				format,
				redesign: !!again,
				query,
				candidates: photos.length,
				readMs: read - started,
				totalMs: Date.now() - started,
				designs: designs.map((made) => made.log)
			})
		);

		return json({
			story: reading.historia,
			image: reading.imagen,
			format,
			photos,
			designs: designs.map(({ direction, idea, token, svg, photo }) => ({ direction, idea, token, svg, photo }))
		});
	} catch (error) {
		if (error instanceof PexelsError) {
			console.error('[tool/scene] pexels:', error.reason);
			return json({ error: 'photos_unavailable' }, { status: 502 });
		}
		console.error('[tool/scene] failed:', error);
		return json({ error: 'server_error' }, { status: 500 });
	}
};
