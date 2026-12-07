import { describe, expect, it } from 'vitest';
import { runMeasured } from './rules';
import { measure } from './checks';
import { statesFrequency } from './frequency';
import { auditMessage, auditSchema } from './prompt';
import type { NewsletterPost, NewsletterSnapshot } from '$lib/server/newsletter';

const ABOUT = 'Cada martes te mando una herramienta que he montado con IA en un negocio real.';

function post(n: number, over: Partial<NewsletterPost> = {}): NewsletterPost {
	return {
		title: `Post ${n}`,
		subtitle: 'Un subtítulo',
		slug: `post-${n}`,
		date: new Date(Date.now() - n * 7 * 86_400_000).toISOString(),
		audience: 'everyone',
		words: 1000,
		reactions: 5,
		comments: 1,
		restacks: 0,
		hasCover: true,
		seoTitle: null,
		seoDescription: null,
		section: null,
		description: '',
		socialTitle: null,
		...over
	};
}

const POSTS = [post(0), post(1), post(2), post(3)];

function snapshot(over: Partial<NewsletterSnapshot>): NewsletterSnapshot {
	return {
		url: 'https://ejemplo.substack.com',
		name: 'Ejemplo',
		tagline: 'Una herramienta cada martes',
		authorName: 'Damian',
		authorBio: 'Programador.',
		language: 'es',
		hasLogo: true,
		hasCoverPhoto: false,
		hasAuthorPhoto: true,
		brandColor: null,
		customDomain: null,
		paymentsEnabled: false,
		pageTitle: 'Ejemplo',
		metaDescription: 'Una herramienta cada martes',
		ogImage: null,
		h1: [],
		buttons: [],
		posts: [],
		subscriberCount: null,
		subscriberCountLabel: '',
		rankingDetail: '',
		bestsellerTier: 0,
		hasRecommendations: false,
		showRecsOnHomepage: true,
		welcomeBlurbs: 0,
		showIntroModule: false,
		hideIntroTitle: false,
		hideIntroSubtitle: false,
		homepageType: 'newspaper',
		noIndex: false,
		noFollow: false,
		firstPostDate: '',
		createdAt: '',
		emailFromName: 'Damian',
		postPreviewLimit: null,
		inviteOnly: false,
		planCount: 0,
		freeTrial: false,
		aboutText: ABOUT,
		aboutRead: true,
		referralsEnabled: false,
		...over
	};
}

function fired(s: NewsletterSnapshot): string[] {
	return runMeasured({ snapshot: s, m: measure(s, Date.now()), bodies: [] }).map((i) => i.rule);
}

describe('acerca-vacio', () => {
	it('fires on an About page that was read and is empty', () => {
		expect(fired(snapshot({ aboutText: '  ' }))).toContain('acerca-vacio');
	});

	it('stays quiet when the page could not be read: that is not the author’s fault', () => {
		expect(fired(snapshot({ aboutText: '', aboutRead: false }))).not.toContain('acerca-vacio');
	});

	it('stays quiet when there is an About page', () => {
		expect(fired(snapshot({}))).not.toContain('acerca-vacio');
	});
});

describe('statesFrequency', () => {
	it('finds the rhythm the way publications actually write it', () => {
		for (const text of [
			'de lunes a viernes a las 7am',
			'Te escribo cada sábado',
			'Un email a la semana con algo que funciona',
			'Los martes, en tu correo',
			'A weekly newsletter about music',
			'I write two newsletters every week',
			'Every Thursday, one essay'
		]) {
			expect(statesFrequency(text), text).toBe(true);
		}
	});

	it('does not invent one', () => {
		expect(statesFrequency('A trustworthy guide to music, books, arts, media & culture')).toBe(false);
		expect(statesFrequency('Ensayos sobre liderazgo y equipos')).toBe(false);
	});

	it('does not read a price as a rhythm', () => {
		// honest-broker.com's About, verbatim: the first version stayed quiet on it.
		expect(statesFrequency('Subscription is free with optional payment of $6 per month')).toBe(false);
		expect(statesFrequency('La suscripción cuesta 5 € al mes')).toBe(false);
		expect(statesFrequency('Te llega un correo al mes')).toBe(true);
	});
});

describe('sin-frecuencia', () => {
	it('fires when neither the tagline nor the About says how often', () => {
		expect(fired(snapshot({ tagline: 'Ensayos', metaDescription: 'Ensayos', aboutText: 'Escribo ensayos.', posts: POSTS }))).toContain('sin-frecuencia');
	});
	it('stays quiet when the About says it', () => {
		expect(fired(snapshot({ tagline: 'Ensayos', metaDescription: '', posts: POSTS }))).not.toContain('sin-frecuencia');
	});
	it('stays quiet when the About could not be read', () => {
		expect(fired(snapshot({ tagline: 'Ensayos', metaDescription: '', aboutText: '', aboutRead: false, posts: POSTS }))).not.toContain('sin-frecuencia');
	});
});

describe('posts-sin-imagen and sin-foto-autor', () => {
	it('fires on a post without its preview image', () => {
		expect(fired(snapshot({ posts: [...POSTS.slice(1), post(9, { hasCover: false })] }))).toContain('posts-sin-imagen');
		expect(fired(snapshot({ posts: POSTS }))).not.toContain('posts-sin-imagen');
	});
	it('fires without an author photo', () => {
		expect(fired(snapshot({ hasAuthorPhoto: false }))).toContain('sin-foto-autor');
		expect(fired(snapshot({}))).not.toContain('sin-foto-autor');
	});
});

function items(s: NewsletterSnapshot) {
	return runMeasured({ snapshot: s, m: measure(s, Date.now()), bodies: [] });
}

const DAY = 86_400_000;
/** Gaps of 3, 3 and 24 days: a median of 3 with a hole eight times as long. */
const IRREGULAR = [0, 3, 6, 30].map((d, n) => post(n, { date: new Date(Date.now() - d * DAY).toISOString() }));

describe('cadencia-irregular', () => {
	it('asks for a rhythm when none is promised', () => {
		const s = snapshot({ tagline: 'Ensayos', metaDescription: '', aboutText: 'Escribo ensayos.', posts: IRREGULAR });
		const item = items(s).find((i) => i.rule === 'cadencia-irregular');
		expect(item?.propuesta).toMatch(/^Elige un día fijo/);
	});

	it('points at the calendar when a rhythm is already promised, instead of asking for one', () => {
		const item = items(snapshot({ posts: IRREGULAR })).find((i) => i.rule === 'cadencia-irregular');
		expect(item?.propuesta).toMatch(/^Ya prometes un ritmo/);
	});
});

describe('buscadores-sin-usar', () => {
	it('reads as sentences: one full stop between parts, one at the end, and a singular for one title', () => {
		const long = 'Un título que se pasa de los sesenta caracteres por bastante margen';
		const s = snapshot({ posts: [post(0, { title: long }), ...POSTS.slice(1)] });
		const evidencia = items(s).find((i) => i.rule === 'buscadores-sin-usar')?.evidencia ?? '';
		expect(evidencia).not.toContain('..');
		expect(evidencia).toMatch(/\.$/);
		expect(evidencia).toContain('1 de tus títulos pasa de 60');
	});
});

describe('the open channel and the About page', () => {
	it('shows the About page to the model but never accepts a quote from it', () => {
		const s = snapshot({ posts: POSTS });
		const { input, haystack } = auditMessage(s, measure(s, Date.now()), [], []);
		expect(input).toContain(ABOUT);
		expect(haystack).not.toContain(ABOUT);
	});

	it('cannot file a finding under acerca: the About pass owns it', () => {
		const schema = auditSchema() as unknown as {
			schema: { properties: { hallazgos: { items: { properties: { dimension: { enum: string[] } } } } } };
		};
		const areas = schema.schema.properties.hallazgos.items.properties.dimension.enum;
		expect(areas).not.toContain('acerca');
		expect(areas).toContain('promesa');
	});
});
