import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { overLimit } from '$lib/server/rate-limit';
import { openDesign, photoDataUri, photoFileUrl, renderScene } from '$lib/server/scene-render';

/**
 * A designed scene as a PNG. It is both the preview on the page and the file
 * somebody takes away, so the two cannot disagree.
 *
 * The design is sealed into `?d=` (see `scene-render.ts`): nothing is stored,
 * the same address always draws the same picture — which is what lets it be
 * cached for a day — and an SVG written by hand is refused before anything is
 * fetched.
 *
 * It is a GET so the page's download button can be a plain link: a download
 * that hangs off a real click is the only kind a browser guarantees.
 */
export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	const design = openDesign(url.searchParams.get('d'));
	if (!design) error(400, 'bad_design');
	if (overLimit('sceneImage', getClientAddress())) error(429, 'rate_limit');

	// null when Pexels did not answer: the design is then drawn without it.
	const photoSrc = await photoDataUri(photoFileUrl(design.photo));
	const png = await renderScene(design.svg, design.format, photoSrc);

	return new Response(png as BodyInit, {
		headers: {
			'Content-Type': 'image/png',
			// A scene that lost its photo must not be cached: the next try may have it.
			'Cache-Control': photoSrc ? 'public, max-age=86400' : 'no-store',
			...(url.searchParams.has('dl') ? { 'Content-Disposition': 'attachment; filename="imagen.png"' } : {})
		}
	});
};
