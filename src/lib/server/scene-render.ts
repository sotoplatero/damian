// Vite hands each file back as a data URI and the bytes come out of that. They
// are imported this way, rather than read from disk, so the bundler packs them
// with the function.
import grotesk400 from '$lib/fonts/postcard/space-grotesk-400.ttf?inline';
import grotesk500 from '$lib/fonts/postcard/space-grotesk-500.ttf?inline';
import grotesk700 from '$lib/fonts/postcard/space-grotesk-700.ttf?inline';
import serif400 from '$lib/fonts/postcard/instrument-serif-400.ttf?inline';
import serif400Italic from '$lib/fonts/postcard/instrument-serif-400-italic.ttf?inline';
import mono400 from '$lib/fonts/postcard/jetbrains-mono-400.ttf?inline';
import mono500 from '$lib/fonts/postcard/jetbrains-mono-500.ttf?inline';
import anton400 from '$lib/fonts/postcard/anton-400.ttf?inline';
import archivoBlack400 from '$lib/fonts/postcard/archivo-black-400.ttf?inline';
import abril400 from '$lib/fonts/postcard/abril-fatface-400.ttf?inline';
import marker400 from '$lib/fonts/postcard/permanent-marker-400.ttf?inline';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm?inline';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { parse, type Font } from '@shuding/opentype.js';
import { seal, unseal } from './seal';
import {
	FAMILIES,
	FORMATS,
	IDENTITY,
	PHOTO_REF,
	ensureSignature,
	readAttrs,
	readSealedDesign,
	textLines,
	type Measure,
	type SceneDesign,
	type SceneFormat,
	type TextLine
} from '$lib/tools/scene/design';

/**
 * Drawing a scene: the model's SVG, with its words turned into outlines in our
 * own typefaces and its photo swapped in, rendered to PNG by resvg.
 *
 * WHY OUTLINES. resvg (the renderer satori uses underneath) cannot be handed
 * font files in this build, and a design must look the same on every server.
 * So each `<text>` is laid out here with opentype.js — real advance widths,
 * kerning, letter-spacing — and replaced by the `<path>` of its glyphs, keeping
 * its fill, transform, opacity, blend mode. A line inside a `<clipPath>` becomes
 * a path inside it, so the photo seen through the letters still works.
 *
 * Satori is not used here at all any more: it lays out boxes, and the point of
 * the SVG is that the design is not boxes (see `design.ts`).
 */

function bytes(dataUri: string): Uint8Array {
	return Uint8Array.from(atob(dataUri.slice(dataUri.indexOf(',') + 1)), (c) => c.charCodeAt(0));
}

const font = (data: string) => {
	const raw = bytes(data);
	return parse(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
};

/**
 * The typefaces a design can be set in: the first three are the image's own
 * since the start; the last four were added on 8 December 2026 so the letters
 * have something to play with (Damian: «hacer arte con las letras») — a very
 * condensed grotesque, a heavy wide one, a fat Didone and a marker hand. All
 * free (OFL, and Apache for the marker), from github.com/google/fonts; the
 * licences are in `src/lib/fonts/postcard/licenses/`. A weight a family does
 * not have falls to the nearest one it does.
 */
const FAMILY_FILES: Record<(typeof FAMILIES)[number], Record<string, string>> = {
	'Space Grotesk': { '400': grotesk400, '500': grotesk500, '700': grotesk700 },
	'Instrument Serif': { '400': serif400, '400i': serif400Italic },
	'JetBrains Mono': { '400': mono400, '500': mono500 },
	Anton: { '400': anton400 },
	'Archivo Black': { '400': archivoBlack400 },
	'Abril Fatface': { '400': abril400 },
	'Permanent Marker': { '400': marker400 }
};

/** Parsed on first use, not at import: only the scene's POST and PNG need them. */
const parsed = new Map<string, Font>();

/** The family a line names, matched loosely: a model writes «Anton, sans-serif» or «'Abril Fatface'». */
function familyOf(asked: string): (typeof FAMILIES)[number] {
	const name = asked.toLowerCase();
	const named = FAMILIES.find((family) => name.includes(family.toLowerCase().split(' ')[0]));
	if (named) return named;
	// A generic name only: the nearest of ours.
	if (name.includes('mono')) return 'JetBrains Mono';
	if (name.includes('serif') && !name.includes('sans')) return 'Instrument Serif';
	return 'Space Grotesk';
}

/** The face a line asks for, or the nearest one we have. */
function faceFor(attrs: Record<string, string>): Font {
	const family = familyOf(attrs['font-family'] ?? '');
	const files = FAMILY_FILES[family];
	const raw = attrs['font-weight'] ?? '400';
	const weight = raw === 'bold' ? 700 : Number(raw) || 400;
	const weights = Object.keys(files).filter((key) => !key.endsWith('i')).map(Number);
	const near = weights.reduce((a, b) => (Math.abs(b - weight) < Math.abs(a - weight) ? b : a));
	const italic = /italic|oblique/.test(attrs['font-style'] ?? '') && files[`${near}i`] ? 'i' : '';
	const key = `${family}|${near}${italic}`;
	if (!parsed.has(key)) parsed.set(key, font(files[`${near}${italic}`]));
	return parsed.get(key)!;
}

const number = (value: string | undefined, fallback: number) => {
	const parsed = parseFloat(value ?? '');
	return Number.isFinite(parsed) ? parsed : fallback;
};

/** A line set with its real font: where it starts and ends, and its outline. */
function setLine(line: TextLine) {
	const { attrs } = line;
	const size = number(attrs['font-size'], 40);
	const face = faceFor(attrs);
	const spacing = attrs['letter-spacing'] ?? '0';
	// letter-spacing comes in em or px; opentype.js wants em.
	const letterSpacing = /em\s*$/.test(spacing) ? number(spacing, 0) : number(spacing, 0) / size;
	const options = { kerning: true, letterSpacing };
	// opentype.js adds the spacing after the last letter too; the ink stops before it.
	const width = face.getAdvanceWidth(line.content, size, options) - letterSpacing * size;
	const anchor = attrs['text-anchor'] ?? 'start';
	const x = number(attrs.x, 0);
	const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
	return {
		left,
		right: left + width,
		path: () => face.getPath(line.content, left, number(attrs.y, 0), size, options).toPathData(2)
	};
}

export const measureLine: Measure = (line) => {
	const { left, right } = setLine(line);
	return { left, right };
};

/** What only a `<text>` understands; everything else carries over to its outline. */
const TEXT_ONLY = new Set([
	'x',
	'y',
	'dx',
	'dy',
	'font-family',
	'font-size',
	'font-weight',
	'font-style',
	'letter-spacing',
	'word-spacing',
	'text-anchor',
	'dominant-baseline',
	'alignment-baseline',
	'text-transform',
	'lengthAdjust',
	'textLength'
]);

/** Every `<text>` replaced by the path of its glyphs. */
export function outlineText(svg: string): string {
	let out = '';
	let from = 0;
	for (const line of textLines(svg)) {
		out += svg.slice(from, line.start);
		from = line.end;
		if (!line.content) continue;
		// The element's own attributes, as written (`line.attrs` also folds the style in).
		const open = svg.slice(line.start, line.end).match(/^<text\b([^>]*)>/)?.[1] ?? '';
		const own = Object.entries(readAttrs(open.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/, '')))
			.filter(([name]) => !TEXT_ONLY.has(name))
			.map(([name, value]) => ` ${name}="${value.replace(/"/g, '&quot;')}"`)
			.join('');
		// Keep the drawing part of a style (a blend mode, an opacity), drop the type part.
		const style = (line.attrs.style ?? '')
			.split(';')
			.map((part) => part.trim())
			.filter((part) => part && !/^(font|letter|text-anchor|text-transform|word)/.test(part))
			.join(';');
		out += `<path d="${setLine(line).path()}"${own}${style ? ` style="${style.replace(/"/g, "'")}"` : ''}/>`;
	}
	return out + svg.slice(from);
}

/**
 * resvg's wasm can be started once per process, and it says so with a throw.
 * The promise lives on `globalThis`, not in this module, because the dev server
 * reloads this module on every edit while resvg stays loaded — MEASURED: every
 * render after a hot reload failed with «Already initialized».
 */
const RESVG = Symbol.for('damian.scene.resvg');
const resvgReady = () => {
	const shared = globalThis as typeof globalThis & { [RESVG]?: Promise<void> };
	return (shared[RESVG] ??= initWasm(bytes(resvgWasm)).catch((error: Error) => {
		if (!/already initialized/i.test(error?.message ?? '')) {
			delete shared[RESVG];
			throw error;
		}
	}));
};

/**
 * The design as a PNG. `photoSrc` is the photo as a data URI, or null when
 * Pexels did not answer — the design is then drawn without it rather than not
 * at all. `width` scales the whole picture (the model's look at its own work
 * does not need the full size).
 */
export async function renderScene(
	svg: string,
	format: SceneFormat,
	photoSrc: string | null,
	width: number = FORMATS[format].width
): Promise<Uint8Array> {
	await resvgReady();
	const withPhoto = svg.replace(
		new RegExp(`href="${PHOTO_REF}"`, 'g'),
		photoSrc ? `href="${photoSrc}"` : 'href="#none"'
	);
	const renderer = new Resvg(outlineText(ensureSignature(withPhoto, format)), {
		fitTo: { mode: 'width', value: width },
		background: '#ffffff'
	});
	try {
		const image = renderer.render();
		const png = image.asPng();
		image.free();
		return png;
	} finally {
		renderer.free();
	}
}

/**
 * The design as the page shows it: an SVG the browser draws, so nothing is
 * rendered on the server until somebody downloads or copies it (Damian,
 * 8 December 2026). The letters go as outlines, the same paths the PNG is
 * drawn from, so the screen and the file cannot disagree and the page loads no
 * fonts. The photo is Pexels' own address, fetched by the browser.
 *
 * It is put straight into the page, so its ids are prefixed: a model's
 * `id="c"` must not meet one of the page's, nor the previous design's.
 */
export function browserSvg(svg: string, format: SceneFormat, photoUrl: string, label: string): string {
	const prefix = `s${Math.random().toString(36).slice(2, 8)}-`;
	const photo = `${photoUrl}?auto=compress&cs=tinysrgb&w=1600`.replace(/&/g, '&amp;');
	return outlineText(ensureSignature(svg, format))
		.replace(new RegExp(`href="${PHOTO_REF}"`, 'g'), `href="${photo}"`)
		.replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
		.replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`)
		.replace(/url\(\s*#([^)\s]+)\s*\)/g, `url(#${prefix}$1)`)
		.replace(/^<svg\b/, `<svg role="img" aria-label="${label.replace(/[<>"&]/g, '')}"`);
}

/**
 * The plainest drawing of the words, for the one case where the model never
 * got them right: wrong words are never drawn. The photo full, a band of ink,
 * the text in lines that fit. It is a safety net, not a design.
 */
export function plainSvg(text: string, format: SceneFormat): string {
	const { width, height } = FORMATS[format];
	const margin = Math.round(width * 0.07);
	const room = width - margin * 2;
	const words = text.split(/\s+/);
	let size = Math.round(width * 0.075);
	let lines: string[] = [];
	const fits = (value: string) =>
		measureLine({ content: value, attrs: { 'font-size': String(size), 'font-weight': '700' }, start: 0, end: 0, inDefs: false, matrix: IDENTITY }).right <= room;
	for (; size > width * 0.03; size -= 2) {
		lines = [];
		for (const word of words) {
			const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
			if (lines.length && fits(joined)) lines[lines.length - 1] = joined;
			else lines.push(word);
		}
		if (lines.every(fits) && lines.length * size * 1.1 < height * 0.4) break;
	}
	const leading = Math.round(size * 1.08);
	const band = lines.length * leading + margin * 2;
	const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	const set = lines
		.map(
			(line, index) =>
				`<text x="${margin}" y="${height - band + margin + size + index * leading - Math.round(size * 0.2)}" font-family="Space Grotesk" font-weight="700" font-size="${size}" letter-spacing="-0.02em" fill="#ffffff">${escape(line)}</text>`
		)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#161514"/><image href="${PHOTO_REF}" x="0" y="0" width="${width}" height="${height - band}" preserveAspectRatio="xMidYMid slice"/>${set}</svg>`;
}

/**
 * A design travels inside the PNG's address, signed (`seal.ts`): there is no
 * store, and the signature is what keeps the route from drawing — and fetching
 * a photo for — an SVG somebody wrote by hand. It is held under what a URL can
 * carry on Vercel (14 KB with the rest of the address); a design set letter by
 * letter deflates well, and one that still does not fit is not chosen.
 */
const MAX_DESIGN_TOKEN = 12000;

export const sealDesign = (design: SceneDesign) => seal(design, MAX_DESIGN_TOKEN, 'tool/scene');
export const openDesign = (token: unknown) => readSealedDesign(unseal(token, MAX_DESIGN_TOKEN));

/** The photo at the size a design is drawn with: room to crop in without going soft. */
export const photoFileUrl = (url: string) => `${url}?auto=compress&cs=tinysrgb&w=2000`;

/** A 2000px JPEG through Pexels' compressor stays well under this. */
const MAX_BYTES = 6_000_000;

/**
 * The photo fetched and inlined as a data URI: resvg does not fetch. On any
 * failure this returns null and the design is drawn without it.
 *
 * THE HOST IS CHECKED HERE AS WELL AS IN `readSealedDesign`. This is the function
 * that makes our server request an address that arrived in a query string, so
 * it does not rely on its caller having validated it.
 */
export async function photoDataUri(url: string): Promise<string | null> {
	if (!url.startsWith('https://images.pexels.com/')) return null;
	try {
		// A second try when the request never got there, as in `pexels.ts`. MEASURED
		// locally: three PNGs rendered at once all lost their photo to a connect
		// timeout, and the same addresses answered in half a second a minute later.
		const ask = () => fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
		const response = await ask().catch(ask);
		if (!response.ok) return null;
		const type = response.headers.get('content-type') ?? '';
		if (!type.startsWith('image/')) return null;
		const body = await response.arrayBuffer();
		if (body.byteLength > MAX_BYTES) return null;
		return `data:${type};base64,${Buffer.from(body).toString('base64')}`;
	} catch {
		return null;
	}
}
