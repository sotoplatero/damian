/**
 * Usage limits, all in one place.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * WHAT THIS IS AND WHAT IT ISN'T
 *
 * The counter lives in the process's memory. On serverless each instance has its
 * own, so the real limit is the configured one MULTIPLIED by however many
 * instances the platform keeps warm. With this site's traffic that will be one
 * or two, so it does stop real abuse; but it is not exact and must not be sold
 * as if it were.
 *
 * An exact daily limit needs a shared store (Redis/KV). That is the only change
 * still pending: `overLimit`'s signature wouldn't have to change, only its
 * insides.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * WHY THE KEY ISN'T ALWAYS THE IP
 *
 * An IP is not a person. On mobile networks thousands of users leave through a
 * handful of IPs, and in an office everyone shares one. A low per-IP limit locks
 * out the colleagues of whoever spent it.
 *
 * That is why the expensive path is limited by EMAIL, which does identify
 * someone, and the free one by IP with generous headroom.
 */

type Hit = { at: number };

/** One bucket per name, so one endpoint can't eat another's quota. */
const buckets = new Map<string, Map<string, Hit[]>>();

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;

/**
 * The site's limits, together so they can be read at a glance.
 *
 * `max` is per `windowMs` and per key. The noted cost is what each one prevents
 * in the worst case, which is the reason the number is that one and not another.
 */
export const LIMITS = {
	/** Any tool's free step. Generous: there is almost no spend here. */
	toolPreview: { max: 15, windowMs: DAY_MS },

	/**
	 * The expensive step, the one that runs after the email is handed over. Three
	 * a day per address is plenty for one's own site, a client's, and a retry. And
	 * it forces an attacker to obtain a valid, non-disposable address every three
	 * uses.
	 */
	toolDelivery: { max: 3, windowMs: DAY_MS },

	/** Per-IP ceiling on the expensive step, so nobody chains a hundred emails from one. */
	toolDeliveryPerIp: { max: 10, windowMs: DAY_MS },

	/**
	 * The archive export: **one per address**, which is what the page promises.
	 *
	 * It is the most expensive thing here in requests to somebody else's server —
	 * the walk plus up to 150 post pages — and it is a one-off by nature: you
	 * download your archive, you keep the file. Three a day like the other tools
	 * would be inviting someone to walk a big publication over and over.
	 *
	 * THE WINDOW IS A MONTH AND THAT IS NOT THE SAME AS FOREVER. The counter is in
	 * this process's memory, so it dies with the instance and a redeploy is a clean
	 * slate for everybody. "One per user" is enforced as far as an in-memory
	 * counter can enforce anything; an exact one needs the shared store this file's
	 * header already names. The month says what the intent is instead of pretending
	 * a day is the whole story.
	 *
	 * It is checked with `remaining()` and only counted after the file is built, so
	 * a download that fails doesn't burn somebody's only go — see the endpoint.
	 */
	archiveExport: { max: 1, windowMs: MONTH_MS },

	/**
	 * And a per-IP ceiling, because an address is cheap to get and this one costs
	 * Substack real requests. Five a day from one IP still covers a household or an
	 * office where two people find the tool the same afternoon.
	 */
	archiveExportPerIp: { max: 5, windowMs: DAY_MS },

	/**
	 * The gap on the board: somebody saying which tool they are missing.
	 *
	 * It costs nothing — no model, no mail, one line in the log — so the limit is
	 * not about money. It is about the log staying readable: this is Damian's
	 * research channel and what makes it worth reading is that every line came
	 * from a different person with a different problem. Five a day is more than
	 * anybody with one real answer needs, and few enough that flooding it takes
	 * deliberate effort.
	 */
	gap: { max: 5, windowMs: DAY_MS },

	/**
	 * An ask to `/tool/scene`: TWO designs side by side, each a vision call (two
	 * when it is looked at again), and the same again for every «otras dos». Its
	 * own counter rather than `toolPreview`'s fifteen, because asking for more
	 * versions of one text a few times would spend a third of that on it.
	 */
	sceneDesign: { max: 30, windowMs: DAY_MS },

	/**
	 * A scene rendered to PNG (`/tool/scene/image.png`). No model and no mail, but
	 * each one is an SVG render plus a photo fetched from Pexels' image host.
	 * The page shows the SVG and only a download or a copy asks for the PNG, so
	 * a design costs none of these until somebody takes it; this covers several
	 * takes of every design `sceneDesign` allows, and it does not cover using
	 * this site as an image server.
	 */
	sceneImage: { max: 120, windowMs: DAY_MS }
} as const;

export type LimitName = keyof typeof LIMITS;

/**
 * Counts an attempt and says whether the limit has been passed.
 *
 * It counts ALWAYS, even when it returns true: that way whoever keeps pushing
 * doesn't recover any sooner by carrying on.
 */
export function overLimit(name: LimitName, key: string): boolean {
	const { max, windowMs } = LIMITS[name];
	const now = Date.now();

	let bucket = buckets.get(name);
	if (!bucket) {
		bucket = new Map();
		buckets.set(name, bucket);
	}

	const recent = (bucket.get(key) ?? []).filter((hit) => now - hit.at < windowMs);
	recent.push({ at: now });
	bucket.set(key, recent);

	// Lazy pruning: without this the Map grows for as long as the instance lives.
	if (bucket.size > 5_000) {
		for (const [k, hits] of bucket) {
			if (hits.every((hit) => now - hit.at >= windowMs)) bucket.delete(k);
		}
	}

	return recent.length > max;
}

/** How much is left in the window, so it can be said in the error message. */
export function remaining(name: LimitName, key: string): number {
	const { max, windowMs } = LIMITS[name];
	const now = Date.now();
	const hits = (buckets.get(name)?.get(key) ?? []).filter((hit) => now - hit.at < windowMs);
	return Math.max(0, max - hits.length);
}
