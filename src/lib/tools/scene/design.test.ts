import { describe, expect, it } from 'vitest';
import {
	PHOTO_REF,
	SIGNATURE,
	SVG_MAX,
	cleanSvg,
	ensureSignature,
	keepsText,
	readSealedDesign,
	readTransform,
	svgProblems,
	textLines,
	wordLines,
	type Measure
} from './design';

const TEXT = 'Nadie te avisa de que el primer cliente llega por un favor.';

const svg = (body: string) =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">${body}</svg>`;

const line = (words: string, x = 80, y = 200, extra = '') =>
	`<text x="${x}" y="${y}" font-family="Space Grotesk" font-weight="700" font-size="80" fill="#fff"${extra}>${words}</text>`;

const GOOD = svg(
	`<rect width="1080" height="1350" fill="#111"/><image href="${PHOTO_REF}" x="0" y="0" width="1080" height="700" preserveAspectRatio="xMidYMid slice"/>` +
		line('Nadie te avisa', 80, 860) +
		line('de que el primer cliente', 80, 950) +
		line('llega por un favor.', 80, 1040) +
		`<text x="1040" y="1310" text-anchor="end" font-family="JetBrains Mono" font-size="22" fill="#fff">${SIGNATURE}</text>`
);

/** A stand-in for the font: 0.5 em a character, anchored as the line asks. */
const measure: Measure = (item) => {
	const x = parseFloat(item.attrs.x ?? '0');
	const width = item.content.length * 0.5 * parseFloat(item.attrs['font-size'] ?? '40');
	const left = item.attrs['text-anchor'] === 'end' ? x - width : x;
	return { left, right: left + width };
};

describe('the words are never rewritten', () => {
	it('reads the lines in order and ignores the signature', () => {
		const lines = wordLines(textLines(GOOD)).map((item) => item.content);
		expect(keepsText(TEXT, lines)).toBe(true);
	});

	it('capitals are the one liberty', () => {
		expect(keepsText(TEXT, ['NADIE TE AVISA', 'de que el primer cliente llega por un favor.'])).toBe(true);
	});

	it('a changed, missing or repeated word fails', () => {
		expect(keepsText(TEXT, ['Nadie te avisa de que el primer cliente llega por casualidad.'])).toBe(false);
		expect(keepsText(TEXT, ['Nadie te avisa', 'llega por un favor.'])).toBe(false);
		expect(keepsText(TEXT, ['favor', TEXT])).toBe(false);
	});

	it('quote marks wrapped around the text come off, unless they are the author’s', () => {
		expect(keepsText(TEXT, [`«${TEXT}»`])).toBe(true);
		expect(keepsText(`«${TEXT}»`, [`«${TEXT}»`])).toBe(true);
		expect(keepsText(`«${TEXT}»`, [TEXT])).toBe(false);
	});

	it('letters set one by one count, and spaces are distance, not characters', () => {
		const letters = [...'Nadie'].map((letter, index) => `<text x="${80 + index * 60}" y="300">${letter}</text>`).join('');
		const set = svg(`<g font-family="Space Grotesk" font-size="90">${letters}</g>` + line('te avisa de que el primer cliente llega por un favor.'));
		expect(keepsText(TEXT, wordLines(textLines(set)).map((item) => item.content))).toBe(true);
		expect(keepsText(TEXT, ['Nadie te avisa de que el primer cliente llega por un favor', '.', 'r'])).toBe(false);
	});

	it('a letter takes its font from the groups around it, and its own word wins', () => {
		const set = svg('<g font-family="Instrument Serif" font-size="120" letter-spacing="-2"><g font-weight="700"><text x="0" y="10" font-size="60">a</text></g></g>');
		const [only] = textLines(set);
		expect(only.attrs['font-family']).toBe('Instrument Serif');
		expect(only.attrs['font-weight']).toBe('700');
		expect(only.attrs['font-size']).toBe('60');
		expect(only.attrs['letter-spacing']).toBe('-2');
	});

	it('a line inside a clipPath still counts, once', () => {
		const clipped = svg(`<defs><clipPath id="c">${line('Nadie te avisa de que el primer cliente llega por un favor.')}</clipPath></defs>`);
		const lines = textLines(clipped);
		expect(lines).toHaveLength(1);
		expect(lines[0].inDefs).toBe(true);
		expect(keepsText(TEXT, lines.map((item) => item.content))).toBe(true);
	});

	it('entities and inner tags read as the letters they draw', () => {
		const [only] = textLines(svg('<text x="0" y="10">a &amp; <tspan>b</tspan>  &#233;</text>'));
		expect(only.content).toBe('a & b é');
	});
});

describe('cleanSvg keeps it to drawing', () => {
	it('drops scripts, styles, handlers and outside links, and keeps the photo and its own ids', () => {
		const dirty = svg(
			`<script>alert(1)</script><style>@import url(http://x.y/a.css);</style>` +
				`<rect width="10" height="10" onload="evil()" fill="url(#g)"/>` +
				`<image href="${PHOTO_REF}" width="10" height="10"/><image xlink:href="http://169.254.169.254/x" width="10" height="10"/>` +
				`<use href="#shape"/><rect fill="url(http://x.y/p.svg#a)" width="1" height="1"/>` +
				`<foreignObject><div>hi</div></foreignObject>`
		);
		const clean = cleanSvg(dirty, 'vertical')!;
		expect(clean).not.toMatch(/script|style>|onload|169\.254|foreignObject|http:\/\/x\.y/);
		expect(clean).toContain(`href="${PHOTO_REF}"`);
		expect(clean).toContain('href="#shape"');
		expect(clean).toContain('fill="url(#g)"');
	});

	it('the photo is material: it can repeat, fade and be masked', () => {
		const treated = svg(
			`<defs><mask id="m"><rect width="500" height="500" fill="#fff"/></mask></defs>` +
				`<image href="${PHOTO_REF}" width="500" height="500" mask="url(#m)" opacity="0.4"/>` +
				`<image href="${PHOTO_REF}" x="500" width="500" height="500" transform="skewX(-12)"/>`
		);
		const clean = cleanSvg(treated, 'vertical')!;
		expect(clean.match(/<image/g)).toHaveLength(2);
		expect(clean).toContain('mask="url(#m)"');
		expect(clean).toContain('opacity="0.4"');
	});

	it('the canvas is the format’s, whatever size was written', () => {
		const clean = cleanSvg('<svg width="10" height="10" viewBox="0 0 10 10"></svg>', 'horizontal')!;
		expect(clean).toContain('width="1600" height="900" viewBox="0 0 1600 900"');
	});

	it('refuses what is not an SVG or is too long to travel', () => {
		expect(cleanSvg('no svg here', 'vertical')).toBeNull();
		expect(cleanSvg(svg(`<desc>${'x'.repeat(SVG_MAX)}</desc>`), 'vertical')).toBeNull();
	});

	it('takes the SVG out of whatever the model wrapped around it', () => {
		expect(cleanSvg('```svg\n' + GOOD + '\n```', 'vertical')).toMatch(/^<svg[\s\S]*<\/svg>$/);
	});
});

describe('svgProblems', () => {
	it('a good design has none', () => {
		expect(svgProblems(GOOD, TEXT, 'vertical', measure)).toEqual([]);
	});

	it('names wrong words, a missing photo, small type and a line off the canvas', () => {
		const bad = svg(
			line('Nadie te avisa de nada', 80, 200) +
				line('de que el primer cliente llega por un favor.', 500, 400) +
				`<text x="80" y="600" font-size="12">${SIGNATURE}x</text>`
		);
		const problems = svgProblems(bad, TEXT, 'vertical', measure);
		expect(problems.some((problem) => problem.includes('no son las del texto original'))).toBe(true);
		expect(problems.some((problem) => problem.includes('falta un <image'))).toBe(true);
		expect(problems.some((problem) => problem.includes('se sale'))).toBe(true);
		expect(problems.some((problem) => problem.includes('no se lee'))).toBe(true);
	});

	it('names two pieces of text that land on each other', () => {
		const crowded = svg(`<image href="${PHOTO_REF}" width="1" height="1"/>` + line('Nadie te avisa de que el primer', 80, 300) + line('cliente llega por un favor.', 200, 320));
		expect(svgProblems(crowded, TEXT, 'vertical', measure).some((problem) => problem.includes('se pisan'))).toBe(true);
	});

	describe('the lines are read in the order of the text', () => {
		const TWO = 'Lo que no se mide no mejora, pero lo que solo se mide tampoco.';
		const photo = `<image href="${PHOTO_REF}" width="1" height="1"/>`;
		const order = (body: string) =>
			svgProblems(svg(photo + body), TWO, 'vertical', measure).filter((problem) => problem.includes('se lee antes'));

		it('a later line drawn above the one before it is caught — the design that got through', () => {
			const found = order(
				line('Lo que no se mide no', 80, 500, ' font-size="40"') +
					line('mejora,', 300, 300) +
					line('pero lo que solo se mide tampoco.', 80, 700, ' font-size="40"')
			);
			expect(found).toHaveLength(1);
			expect(found[0]).toContain('«mejora,»');
			expect(found[0]).toContain('más arriba');
		});

		it('a later line to the left on the same height is caught', () => {
			const found = order(
				line('Lo que no se mide no mejora,', 700, 400, ' font-size="20"') +
					line('pero lo que solo se mide tampoco.', 40, 400, ' font-size="20"')
			);
			expect(found).toHaveLength(1);
			expect(found[0]).toContain('a su izquierda');
		});

		it('top to bottom, a new column to the right and letters that climb all read on', () => {
			expect(order(line('Lo que no se mide no mejora,', 80, 300, ' font-size="30"') + line('pero lo que solo se mide tampoco.', 80, 500, ' font-size="30"'))).toEqual([]);
			// A second column, starting higher, to the right of where the first ends.
			expect(order(line('Lo que no se mide no mejora,', 40, 600, ' font-size="30"') + line('pero lo que solo se mide tampoco.', 600, 200, ' font-size="20"'))).toEqual([]);
			// Letters set one by one, each a little higher and further right.
			const climb = [...'tampoco.'].map((letter, index) => `<text x="${400 + index * 60}" y="${900 - index * 40}" font-size="80">${letter}</text>`).join('');
			expect(order(line('Lo que no se mide no mejora, pero lo que solo se mide', 40, 600, ' font-size="20"') + climb)).toEqual([]);
		});

		it('a rotated line is not judged', () => {
			expect(order(line('Lo que no se mide no mejora,', 80, 600, ' font-size="30"') + `<g transform="rotate(-20)">${line('pero lo que solo se mide tampoco.', 80, 100, ' font-size="30"')}</g>`)).toEqual([]);
		});

		it('a line moved by translate and scale is judged where it lands', () => {
			// y=0 in the line, but the group puts it at 700 on the canvas: below, fine.
			const moved = `<g transform="translate(40 700) scale(0.5)">${line('pero lo que solo se mide tampoco.', 0, 0, ' font-size="40"')}</g>`;
			expect(order(line('Lo que no se mide no mejora,', 80, 400, ' font-size="40"') + moved)).toEqual([]);
			// The same line lifted to 100: above, and it starts left of where the first ends.
			expect(order(line('Lo que no se mide no mejora,', 80, 400, ' font-size="40"') + moved.replace('700', '100'))).toHaveLength(1);
		});
	});

	it('reads a transform into one matrix, and refuses what is not one', () => {
		const [a, b, c, d, e, f] = readTransform('translate(10, 20) scale(2)')!;
		expect([a, b, c, d, e, f]).toEqual([2, 0, 0, 2, 10, 20]);
		const turned = readTransform('rotate(90 100 100)')!;
		expect(turned.map((part) => Math.round(part))).toEqual([0, 1, -1, 0, 200, 0]);
		expect(readTransform('perspective(3)')).toBeNull();
		expect(readTransform('scale()')).toBeNull();
	});

	it('type is as small as it is drawn: a scale counts', () => {
		const shrunk = svg(`<image href="${PHOTO_REF}" width="1" height="1"/><g transform="scale(0.2)">${line(TEXT, 80, 200, ' font-size="100"')}</g>`);
		expect(svgProblems(shrunk, TEXT, 'vertical', measure).some((problem) => problem.includes('va a 20 px'))).toBe(true);
	});

	it('a rotated line or one inside a clipPath is not measured against the canvas', () => {
		const moved = svg(
			`<image href="${PHOTO_REF}" width="1" height="1"/>` +
				`<g transform="rotate(-90 540 675)">${line('Nadie te avisa de que el primer cliente', 600)}</g>` +
				`<clipPath id="c">${line('llega por un favor.', 900)}</clipPath>`
		);
		expect(svgProblems(moved, TEXT, 'vertical', measure)).toEqual([]);
	});
});

describe('the signature', () => {
	it('is added when the design forgot it, and not twice', () => {
		const without = svg(line('hola'));
		const signed = ensureSignature(without, 'vertical');
		expect(textLines(signed).filter((item) => item.content === SIGNATURE)).toHaveLength(1);
		expect(ensureSignature(signed, 'vertical')).toBe(signed);
	});
});

describe('a sealed design', () => {
	it('opens when its photo is on Pexels, and is refused otherwise', () => {
		const design = { format: 'vertical', photo: 'https://images.pexels.com/photos/1/a.jpeg', svg: GOOD };
		expect(readSealedDesign(design)?.svg).toContain(`href="${PHOTO_REF}"`);
		expect(readSealedDesign({ ...design, photo: 'http://169.254.169.254/latest' })).toBeNull();
		expect(readSealedDesign({ ...design, format: 'poster' })).toBeNull();
		expect(readSealedDesign({ ...design, svg: 'nothing' })).toBeNull();
	});
});
