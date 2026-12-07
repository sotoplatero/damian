/**
 * One page of Substack's `/api/v1/archive`, whatever shape it arrived in.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * THE ENDPOINT CHANGED UNDER US (measured 7 December 2026)
 *
 *  - It used to answer a bare array of posts, paged with `offset` and a
 *    `limit` of up to 50.
 *  - It now answers `{ posts, nextCursor }`. `offset` is rejected outright
 *    (400 "Invalid value"), `limit` tops out at **25** (30 is rejected), and
 *    the next page is `?cursor=<nextCursor>`. The cursor is base64 JSON holding
 *    the last post's `post_date`; it is `null` on the last page.
 *  - Walked to exhaustion by cursor: kloshletter 233 posts in 10 pages,
 *    honest-broker.com 1373 in 55, **no duplicate** — the 440-odd imported
 *    posts dated 2000-01-01 carry distinct microseconds, so the date cursor
 *    doesn't stall on them.
 *
 * Every reader of the archive assumed an array, so on the day it changed they
 * all saw zero posts at once and none of them failed loudly: the audit judged
 * empty publications, the home lost its latest issues, `/tool/archive` answered
 * «blocked». Same lesson as `preloads()` in `server/substack.ts`: read every
 * shape Substack has shipped, here, once.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Pure (no fetch, no node imports) because the home page's `issues.ts` uses it
 * as well as the server modules.
 */

/** What a page is: the entries, and how to ask for the next one. */
export type ArchivePage = {
	posts: unknown[];
	/** The new shape's cursor. `null` on its last page AND always in the old shape. */
	nextCursor: string | null;
	/** Which shape it was: the old one pages by `offset`, the new one by `cursor`. */
	paging: 'offset' | 'cursor';
};

/** The largest `limit` the current endpoint accepts. */
export const ARCHIVE_PAGE_MAX = 25;

/**
 * `null` for anything that isn't a page: an `{ errors }` answer to a bad
 * parameter, HTML from a challenge, or nothing at all.
 */
export function readArchivePage(payload: unknown): ArchivePage | null {
	if (Array.isArray(payload)) return { posts: payload, nextCursor: null, paging: 'offset' };
	if (!payload || typeof payload !== 'object') return null;
	const page = payload as Record<string, unknown>;
	if (!Array.isArray(page.posts)) return null;
	const cursor = page.nextCursor;
	return {
		posts: page.posts,
		nextCursor: typeof cursor === 'string' && cursor ? cursor : null,
		paging: 'cursor'
	};
}
