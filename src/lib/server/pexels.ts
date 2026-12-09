import { env } from '$env/dynamic/private';

/**
 * The Pexels client. One function, because one thing is asked of Pexels here:
 * photos for a search phrase.
 *
 * It lives in `$lib/server` like every other external API of this site, so a
 * second tool that wants photos imports this instead of writing its own fetch.
 *
 * WHAT A PHOTO IS WORTH TO US IS ITS `alt`. The model that chooses among the
 * candidates never sees a pixel — it reads Pexels' own description of each
 * photo — so a photo without one cannot be judged and is dropped here.
 *
 * Key: `PEXELS_API_KEY` (free at pexels.com/api). The free tier is 200 requests
 * an hour and 20,000 a month; one composed image spends three.
 */

const ENDPOINT = 'https://api.pexels.com/v1/search';
const TIMEOUT_MS = 6000;

export type PexelsOrientation = 'portrait' | 'landscape' | 'square';

export type PexelsPhoto = {
	id: number;
	/** Pexels' own description of the picture. Never empty: see above. */
	alt: string;
	/** The photo's page on Pexels, for the credit. */
	page: string;
	photographer: string;
	photographerUrl: string;
	/** The original file on images.pexels.com; crops are query strings on it. */
	original: string;
	/** Its average colour, shown while the photo loads. */
	color: string;
	width: number;
	height: number;
};

export class PexelsError extends Error {
	constructor(public reason: 'no_key' | 'refused' | 'unreachable') {
		super(`pexels: ${reason}`);
	}
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** One raw API photo into ours, or null when it lacks what we need. Pure. */
export function readPhoto(raw: unknown): PexelsPhoto | null {
	const photo = (raw ?? {}) as Record<string, unknown>;
	const src = (photo.src ?? {}) as Record<string, unknown>;
	const original = text(src.original);
	const alt = text(photo.alt);
	if (typeof photo.id !== 'number' || !alt) return null;
	// Only Pexels' own image host: this address is later fetched by our server.
	if (!original.startsWith('https://images.pexels.com/')) return null;
	return {
		id: photo.id,
		alt,
		page: text(photo.url),
		photographer: text(photo.photographer),
		photographerUrl: text(photo.photographer_url),
		original,
		color: /^#[0-9a-f]{6}$/i.test(text(photo.avg_color)) ? text(photo.avg_color) : '#161514',
		width: typeof photo.width === 'number' ? photo.width : 0,
		height: typeof photo.height === 'number' ? photo.height : 0
	};
}

/**
 * Photos for a phrase. An empty list is a valid answer (nothing matched); a
 * thrown `PexelsError` means the search itself could not be made.
 */
export async function searchPhotos(
	query: string,
	orientation: PexelsOrientation,
	perPage = 12
): Promise<PexelsPhoto[]> {
	const key = env.PEXELS_API_KEY;
	if (!key) throw new PexelsError('no_key');

	const url = new URL(ENDPOINT);
	url.searchParams.set('query', query);
	url.searchParams.set('orientation', orientation);
	url.searchParams.set('per_page', String(perPage));

	// A second try when the request never got there. MEASURED on a machine with
	// slow DNS: the first search after a cold start timed out and the next ones
	// answered in 0.3 s. An HTTP error is an answer and is not retried.
	const ask = () =>
		fetch(url, { headers: { Authorization: key }, signal: AbortSignal.timeout(TIMEOUT_MS) });
	let response: Response;
	try {
		response = await ask().catch(ask);
	} catch {
		throw new PexelsError('unreachable');
	}
	if (!response.ok) {
		console.error('[pexels] search refused:', response.status);
		throw new PexelsError('refused');
	}
	const data = (await response.json().catch(() => ({}))) as { photos?: unknown };
	const photos = Array.isArray(data.photos) ? data.photos : [];
	return photos.map(readPhoto).filter((photo): photo is PexelsPhoto => photo !== null);
}
