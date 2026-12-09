/**
 * A scene's design: an SVG the model writes by hand, looking at the photo.
 *
 * THERE ARE NO TEMPLATES, AND NO LAYOUT VOCABULARY EITHER. Two earlier versions
 * gave the model a schema to fill — first fixed layouts, then free boxes (a
 * photo box, fields of colour, blocks of text) — and Damian called both «un
 * desastre» and «básico y sin arte». The second one is the lesson: a schema of
 * boxes IS a template, one level down. Whatever the model decided, every image
 * came out as a photo in a rectangle next to a block of text, because that was
 * all the schema could say. In SVG the letters become material — each one
 * placed, sized, turned and coloured on its own — and so does the photo: it can
 * be transparent, repeated, deformed, masked, textured. What the model never
 * does is GENERATE an image; it designs with the photo it chose and the type.
 *
 * This module is what makes a hand-written SVG SAFE to draw, without touching
 * its taste:
 *
 *   - `cleanSvg` keeps it to drawing: no scripts, no styles, no links to
 *     anything but the photo and its own definitions.
 *   - THE VISITOR'S WORDS ARE NEVER REWRITTEN. The letters of every `<text>`,
 *     read in order, must be the letters of the original text (`keepsText`);
 *     capitals are allowed, and spaces don't count, because a design that sets
 *     each letter on its own draws a space as a distance, not a character.
 *   - `svgProblems` names what is measurably wrong (words, type too small to
 *     read, a line off the canvas) so the model can fix it when it looks at its
 *     own render.
 *
 * Everything here is pure: measuring a line needs the font files, so the
 * caller hands `svgProblems` a `measure`.
 */

export const FORMATS = {
	cuadrado: { width: 1080, height: 1080, label: 'Cuadrado', orientation: 'square' },
	vertical: { width: 1080, height: 1350, label: 'Vertical', orientation: 'portrait' },
	historia: { width: 1080, height: 1920, label: 'Historia', orientation: 'portrait' },
	horizontal: { width: 1600, height: 900, label: 'Horizontal', orientation: 'landscape' }
} as const;
export type SceneFormat = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as SceneFormat[];

export const TEXT_MIN = 4;
export const TEXT_MAX = 280;

/** The families a design can be set in; `scene-render.ts` has their files. */
export const FAMILIES = [
	'Space Grotesk',
	'Instrument Serif',
	'JetBrains Mono',
	'Anton',
	'Archivo Black',
	'Abril Fatface',
	'Permanent Marker'
] as const;

export const SIGNATURE = 'damiansoto.me';
/** What the model writes as the photo's address; the renderer swaps the photo in. */
export const PHOTO_REF = 'foto';
/**
 * An SVG longer than this is refused. MEASURED, 8 December 2026: designs set
 * line by line were 1.2k to 2.7k characters; one that sets letters one by one
 * is several times that, and deflates well because the letters repeat their
 * attributes. The cap is about the address the design travels in, not taste.
 */
export const SVG_MAX = 16000;
/** The smallest type, as a share of the canvas width: it is read on a phone. */
export const MIN_SIZE_SHARE = 0.022;

export const PEXELS_PHOTO = /^https:\/\/images\.pexels\.com\/photos\/[\w\-./]+$/;

export type Candidate = { url: string; width: number; height: number; color: string };

export type SceneDesign = {
	format: SceneFormat;
	/** The chosen photo's original on images.pexels.com, without a query string. */
	photo: string;
	svg: string;
};

// ---------------------------------------------------------------- reading tags

type Attrs = Record<string, string>;

const ATTR = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function readAttrs(source: string): Attrs {
	const out: Attrs = {};
	for (const match of source.matchAll(ATTR)) out[match[1]] = match[2] ?? match[3] ?? '';
	// `style="a:b; c:d"` counts as attributes too: a model writes both.
	if (out.style) {
		for (const part of out.style.split(';')) {
			const at = part.indexOf(':');
			if (at > 0) out[part.slice(0, at).trim()] ??= part.slice(at + 1).trim();
		}
	}
	return out;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&', nbsp: ' ' };

export const decodeEntities = (value: string) =>
	value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name: string) =>
		name[0] === '#'
			? String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)))
			: (ENTITIES[name.toLowerCase()] ?? whole)
	);

export type TextLine = {
	/** What it says, as drawn: inner tags gone, entities decoded, spaces squashed. */
	content: string;
	attrs: Attrs;
	/** Where the whole `<text>…</text>` element sits in the SVG. */
	start: number;
	end: number;
	/** Inside `<clipPath>`, `<mask>`, `<defs>`, `<pattern>`: a shape, not ink on the canvas. */
	inDefs: boolean;
	/**
	 * Every transform from the canvas down to it, its own included, composed into
	 * one; null when one of them could not be read. Its x and y are in the space
	 * this maps onto the canvas.
	 */
	matrix: Matrix | null;
};

/** An SVG transform as `[a, b, c, d, e, f]`: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const times = ([a1, b1, c1, d1, e1, f1]: Matrix, [a2, b2, c2, d2, e2, f2]: Matrix): Matrix => [
	a1 * a2 + c1 * b2,
	b1 * a2 + d1 * b2,
	a1 * c2 + c1 * d2,
	b1 * c2 + d1 * d2,
	a1 * e2 + c1 * f2 + e1,
	b1 * e2 + d1 * f2 + f1
];

/** A `transform` attribute as one matrix, or null when any part of it is not SVG. */
export function readTransform(value: string): Matrix | null {
	let matrix = IDENTITY;
	const rest = value.replace(/(\w+)\s*\(([^)]*)\)/g, (_whole, name: string, args: string) => {
		const n = args.split(/[\s,]+/).filter(Boolean).map(Number);
		const rad = ((n[0] ?? 0) * Math.PI) / 180;
		let step: Matrix | null = null;
		if (name === 'matrix' && n.length === 6) step = n as Matrix;
		else if (name === 'translate' && n.length >= 1) step = [1, 0, 0, 1, n[0], n[1] ?? 0];
		else if (name === 'scale' && n.length >= 1) step = [n[0], 0, 0, n[1] ?? n[0], 0, 0];
		else if (name === 'rotate' && n.length >= 1) {
			const [cx, cy] = [n[1] ?? 0, n[2] ?? 0];
			step = times(times([1, 0, 0, 1, cx, cy], [Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
		} else if (name === 'skewX' && n.length === 1) step = [1, 0, Math.tan(rad), 1, 0, 0];
		else if (name === 'skewY' && n.length === 1) step = [1, Math.tan(rad), 0, 1, 0, 0];
		if (!step || step.some((part) => !Number.isFinite(part))) matrix = [NaN, 0, 0, 0, 0, 0];
		else matrix = times(matrix, step);
		return '';
	});
	return rest.replace(/[\s,]/g, '') === '' && Number.isFinite(matrix[0]) ? matrix : null;
}

const TAG = /<(\/?)([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const DEFS = new Set(['clipPath', 'mask', 'defs', 'pattern', 'symbol', 'marker']);

/** Every `<text>` in document order, with what surrounds it. */
/** What a `<text>` takes from the groups around it when it does not say it itself. */
const INHERITED = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor'];

export function textLines(svg: string): TextLine[] {
	const lines: TextLine[] = [];
	const stack: { name: string; defs: boolean; matrix: Matrix | null; type: Attrs }[] = [];
	let open: { start: number; after: number; attrs: Attrs; inDefs: boolean; matrix: Matrix | null } | null = null;
	for (const match of svg.matchAll(TAG)) {
		const [whole, closing, name, rawAttrs, selfClosing] = match;
		const index = match.index ?? 0;
		if (open) {
			if (closing && name === 'text') {
				const content = decodeEntities(svg.slice(open.after, index).replace(/<[^>]*>/g, ''))
					.replace(/\s+/g, ' ')
					.trim();
				lines.push({ content, attrs: open.attrs, start: open.start, end: index + whole.length, inDefs: open.inDefs, matrix: open.matrix });
				open = null;
			}
			continue; // tags inside a <text> are ignored: a line is one element
		}
		if (closing) {
			const at = stack.map((entry) => entry.name).lastIndexOf(name);
			if (at >= 0) stack.length = at;
			continue;
		}
		const own = readAttrs(rawAttrs);
		const parent = stack.at(-1);
		const defs = (parent?.defs ?? false) || DEFS.has(name);
		const above = parent ? parent.matrix : IDENTITY;
		const mine = own.transform === undefined ? IDENTITY : readTransform(own.transform);
		const matrix = above && mine ? times(above, mine) : null;
		const type: Attrs = { ...parent?.type };
		for (const key of INHERITED) if (own[key] !== undefined) type[key] = own[key];
		if (name === 'text') {
			if (selfClosing) continue;
			open = { start: index, after: index + whole.length, attrs: { ...type, ...own }, inDefs: defs, matrix };
			continue;
		}
		if (!selfClosing) stack.push({ name, defs, matrix, type });
	}
	return lines;
}

// ----------------------------------------------------------------- the words

const squash = (value: string) => value.replace(/\s+/g, ' ').trim();
const QUOTES: [string, string][] = [
	['«', '»'],
	['"', '"'],
	['“', '”']
];

/**
 * Whether the lines, read in order, carry the original text's letters, all of
 * them, each once, in order. Capitals are a liberty (a line set in caps is
 * written in caps) and so are spaces: a design that sets letters one by one
 * draws the gap between words as distance. Quote marks wrapped around the whole
 * text come off when the author didn't write them: MEASURED in the first
 * version, two designs in three wrapped the text in «».
 */
export function keepsText(original: string, lines: string[]): boolean {
	const letters = (value: string) => value.replace(/\s+/g, '').toLocaleLowerCase('es');
	let said = letters(lines.join(''));
	const meant = letters(original);
	for (const [open, close] of QUOTES) {
		if (said.startsWith(open) && said.endsWith(close) && !meant.startsWith(open)) {
			said = said.slice(open.length, -close.length);
		}
	}
	return said === meant;
}

/** The lines that carry the visitor's text: every `<text>` but the signature. */
export const wordLines = (lines: TextLine[]) => lines.filter((line) => line.content !== SIGNATURE);

// ------------------------------------------------------------- making it safe

const DROP_WHOLE = /<(script|style|foreignObject|title|desc|metadata|a|iframe|audio|video)\b[\s\S]*?<\/\1\s*>/gi;
const DROP_EMPTY = /<(script|style|foreignObject|a|iframe|audio|video)\b[^>]*\/>/gi;

/**
 * The model's SVG, kept to drawing. Returns null when there is no SVG in it or
 * it is too long to travel in an address.
 *
 * Nothing here judges the design. It removes what could reach outside the
 * picture: scripts, styles (and with them `@import`), event handlers, links,
 * and any reference that is not the photo or one of its own `#ids`. The PNG is
 * the only thing ever served, never this markup, but it is still read by a
 * renderer on our server.
 */
export function cleanSvg(raw: string, format: SceneFormat): string | null {
	const from = raw.indexOf('<svg');
	const to = raw.lastIndexOf('</svg>');
	if (from < 0 || to < from) return null;
	let svg = raw.slice(from, to + '</svg>'.length);
	if (svg.length > SVG_MAX) return null;

	svg = svg
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
		.replace(/<[!?][^>]*>/g, '')
		.replace(DROP_WHOLE, '')
		.replace(DROP_EMPTY, '')
		// Event handlers, in any quoting.
		.replace(/\s+on[\w-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
		// A link is the photo or one of the drawing's own ids, nothing else.
		.replace(/\s+((?:xlink:)?href)\s*=\s*("([^"]*)"|'([^']*)')/gi, (whole, _name, _quoted, a, b) => {
			const value = (a ?? b ?? '').trim();
			return value === PHOTO_REF || /^#[\w-]+$/.test(value) ? ` href="${value}"` : '';
		})
		// url(...) in a paint or a filter: only to an id in the drawing.
		.replace(/url\(\s*(['"]?)([^)'"]*)\1\s*\)/gi, (whole, _q, target: string) =>
			/^#[\w-]+$/.test(target.trim()) ? `url(${target.trim()})` : 'none'
		);

	// The canvas is ours: its size is the format's, whatever was written.
	const { width, height } = FORMATS[format];
	svg = svg.replace(/^<svg\b[^>]*>/, (open) => {
		const attrs = readAttrs(open);
		delete attrs.width;
		delete attrs.height;
		delete attrs.viewBox;
		delete attrs.style;
		delete attrs.xmlns;
		const rest = Object.entries(attrs)
			.filter(([name]) => !/^xmlns:/.test(name) && name !== 'version')
			.map(([name, value]) => ` ${name}="${value.replace(/"/g, '&quot;')}"`)
			.join('');
		return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${rest}>`;
	});
	return svg;
}

/**
 * The signature, added when the design forgot it. White in «difference» reads
 * on any ground, which is why a fallback can use it without looking.
 */
export function ensureSignature(svg: string, format: SceneFormat): string {
	if (textLines(svg).some((line) => line.content === SIGNATURE)) return svg;
	const { width, height } = FORMATS[format];
	const size = Math.round(width * 0.022);
	const line = `<text x="${width - size * 2}" y="${height - size * 2}" text-anchor="end" font-family="JetBrains Mono" font-weight="500" font-size="${size}" fill="#ffffff" style="mix-blend-mode:difference">${SIGNATURE}</text>`;
	return svg.replace(/<\/svg>\s*$/, `${line}</svg>`);
}

// ------------------------------------------------------- what is still wrong

/** Where a line's ink starts and ends on the x axis, measured with its real font. */
export type Measure = (line: TextLine) => { left: number; right: number };

/** A line where it lands on the canvas: its ink from left to right, its baseline, its size. */
type Placed = { line: TextLine; left: number; right: number; y: number; size: number };

/** How much a transform scales type: 1 when it can't be read. */
const scaleOf = (matrix: Matrix | null) => (matrix ? Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])) : 1);

/**
 * Where a line lands on the canvas, or null when it has no box we can trust:
 * inside a clip path or a mask, or turned, skewed or flipped by a transform.
 * Moved and scaled lines are measured — MEASURED on 22 real designs, about half
 * the transforms around their type were `translate` and `scale` alone, and
 * skipping every transformed line left the letters-that-move direction with
 * nothing measured at all.
 */
function place(line: TextLine, measure: Measure): Placed | null {
	const m = line.matrix;
	if (line.inDefs || !m) return null;
	const [a, b, c, d, e, f] = m;
	if (Math.abs(b) > 1e-6 || Math.abs(c) > 1e-6 || a <= 0 || d <= 0) return null;
	const y = parseFloat(line.attrs.y ?? '');
	if (!Number.isFinite(y)) return null;
	const { left, right } = measure(line);
	const size = (parseFloat(line.attrs['font-size'] ?? '') || 40) * d;
	return { line, left: a * left + e, right: a * right + e, y: d * y + f, size };
}

/**
 * Lines drawn in another order than they are read. `keepsText` checks the
 * order of the `<text>` elements in the SVG, not on the picture, and MEASURED:
 * a design drew «mejora,» above «Lo que no se mide no» with the elements in the
 * right order, and nothing flagged it.
 *
 * Each straight line is compared with the one before it in the text. Going
 * down is reading on; going right on the same height is reading on; going UP
 * is only reading on when the line starts to the right of where the previous
 * one ends — a new column, or letters that climb as they go. Anything else
 * reads backwards. Lines `place` can't put on the canvas are skipped, as in the
 * other measures.
 */
function readingOrder(words: TextLine[], measure: Measure): string[] {
	const placed = words.map((line) => place(line, measure)).filter((item) => item !== null);
	const problems: string[] = [];
	for (let i = 1; i < placed.length; i++) {
		const before = placed[i - 1];
		const after = placed[i];
		// Two baselines closer than half the smaller size are the same row.
		const row = Math.min(before.size, after.size) / 2;
		const higher = after.y < before.y - row;
		const sameRow = Math.abs(after.y - before.y) <= row;
		const backwards =
			(higher && after.left < before.right) || (sameRow && after.right <= before.left);
		if (backwards) {
			problems.push(
				`«${after.line.content}» va después de «${before.line.content}» en el texto, pero en la imagen se lee antes (${higher ? 'está más arriba' : 'está a su izquierda'}). Colócalas para que la frase se lea en su orden: de arriba abajo, y de izquierda a derecha a la misma altura; una línea solo puede subir si empieza a la derecha de donde acaba la anterior.`
			);
		}
	}
	return problems;
}

/**
 * What is measurably wrong with a design, in words the model can act on. Taste
 * is not judged here: the model judges that when it looks at its own render.
 */
export function svgProblems(svg: string, text: string, format: SceneFormat, measure: Measure): string[] {
	const { width } = FORMATS[format];
	const problems: string[] = [];
	const all = textLines(svg);
	const words = wordLines(all);

	if (!keepsText(text, words.map((line) => line.content))) {
		problems.push(
			`Las letras de los <text>, leídas en el orden del SVG, no son las del texto original. Dicen «${squash(words.map((line) => line.content).join(' '))}» y tienen que ser exactamente las letras de «${text}», en su orden (solo se permite ponerlas en mayúsculas). Cada letra una vez: ninguna repetida como adorno, ninguna que falte, los signos incluidos.`
		);
	}
	if (!svg.includes(`href="${PHOTO_REF}"`)) {
		problems.push(`No has puesto la foto: falta un <image href="${PHOTO_REF}" …/>.`);
	}

	// Two pieces of text on top of each other. MEASURED on the first designs set
	// letter by letter: a «400» landed on «leen» and the model's own look at the
	// proof did not see it. Only lines `place` can put on the canvas are compared.
	const ink = all
		.map((line) => place(line, measure))
		.filter((item) => item !== null)
		.map((item) => ({ ...item, top: item.y - item.size * 0.7, bottom: item.y + item.size * 0.12 }));
	for (let a = 0; a < ink.length; a++) {
		for (let b = a + 1; b < ink.length; b++) {
			const one = ink[a];
			const two = ink[b];
			const across = Math.min(one.right, two.right) - Math.max(one.left, two.left);
			const down = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top);
			if (across > 4 && down > 4) {
				problems.push(
					`«${one.line.content}» y «${two.line.content}» se pisan. Si no es un solapamiento buscado, sepáralos.`
				);
			}
		}
	}

	problems.push(...readingOrder(words, measure));

	const smallest = Math.round(width * MIN_SIZE_SHARE);
	for (const line of all) {
		if (line.inDefs) continue;
		// The size as drawn: a font-size of 200 inside scale(0.1) is 20 px.
		const size = Math.round(parseFloat(line.attrs['font-size'] ?? '') * scaleOf(line.matrix) * 10) / 10;
		if (line.content !== SIGNATURE && Number.isFinite(size) && size < smallest) {
			problems.push(`«${line.content}» va a ${size} px: en un móvil no se lee. Nada por debajo de ${smallest} px.`);
		}
		const placed = place(line, measure);
		if (!placed) continue;
		const { left, right } = placed;
		if (left < 0 || right > width) {
			problems.push(
				`«${line.content}» mide ${Math.round(right - left)} px y va de x=${Math.round(left)} a x=${Math.round(right)}: se sale de un lienzo de ${width} px de ancho. Si no es un corte buscado, hazla más pequeña o pártela.`
			);
		}
	}
	return problems;
}

/** A design out of an address: checked again, because an address can be typed. */
export function readSealedDesign(value: unknown): SceneDesign | null {
	const design = (value ?? {}) as Record<string, unknown>;
	if (!FORMAT_IDS.includes(design.format as SceneFormat)) return null;
	if (typeof design.photo !== 'string' || !PEXELS_PHOTO.test(design.photo)) return null;
	if (typeof design.svg !== 'string') return null;
	const format = design.format as SceneFormat;
	const svg = cleanSvg(design.svg, format);
	return svg ? { format, photo: design.photo, svg } : null;
}
