import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * The About tool became the whole-newsletter audit in December 2026: the About
 * page is now one section of `/tool/newsletter`, rewrite included. Its address
 * was on the home page and in every share of it, so it lands on the audit.
 *
 * 308 and not the 307 the removed postcard uses: this is a permanent move to a
 * page that does the same job and more, not a dead end sent home.
 */
export const GET: RequestHandler = () => {
	redirect(308, '/tool/newsletter');
};
