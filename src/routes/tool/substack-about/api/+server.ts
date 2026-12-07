import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Skills installed before December 2026 still POST here. A 308 keeps the
 * method and the body, so `{ step, url }` and `{ step, url, email }` arrive at
 * `/tool/newsletter`, which takes both with the same names. The answer has the
 * audit's shape, not the old About shape: the old skill prints whatever comes
 * back, so it degrades to showing more, not to an error.
 */
export const POST: RequestHandler = () => {
	redirect(308, '/tool/newsletter');
};
