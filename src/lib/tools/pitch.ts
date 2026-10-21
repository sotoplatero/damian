/**
 * The case a tool page makes BELOW its form, for whoever arrives cold.
 *
 * A tool page used to be a headline, one sentence and a field — right for a
 * reader coming from the newsletter, who already knows why they're here, and
 * nothing at all for someone landing from a shared link, who was asked for an
 * address by a page that had shown them nothing. This is the same argument the
 * resources lost the same way (see `contents` in `resources/list.ts`): a page
 * that asks before it shows is asking for trust it hasn't earned.
 *
 * IT IS SET AS THE HOME IS SET, not as a column: a mango hero holding the form,
 * full-bleed bands with a 900 band title on the 12-column grid, rows on
 * hairlines under a 3px rule, the method as a quote with its phrase on the mango
 * highlighter (the letter band's layout), and an ink close that asks again with
 * a real second form — the home's `#alta`. The first version sat in the 46rem
 * column with grey boxes and small headings, and read as a different site from
 * the landing that sent people here (Damian, 21 October 2026).
 *
 * What it sells is the RESULT and the JUDGEMENT, never the tool as a product:
 * PRODUCT.md is explicit that presenting the tools as products for sale argues
 * against the site's own thesis. So the order is fixed — a real example first,
 * then what you take, how it decides and what it refuses, the practical
 * questions — and there is no field for testimonials, ratings or user counts,
 * because none exist and none may be made up.
 */

/** A band's headline and the one phrase in it that rides the mango marker. */
export type Marked = {
	title: string;
	/** Must be a fragment of `title`; if it isn't, the title paints plain. */
	mark: string;
};

/** One row: a 900 name on the left half of the grid, its text on the right. */
export type PitchRow = { name: string; text: string };

export type ToolPitch = {
	/**
	 * The real example. The rows themselves are drawn by the page (a snippet),
	 * because every tool's result has its own shape; this is its band head. It
	 * must be a real run on Damian's own material — never somebody else's
	 * writing republished on this site — and `intro` says whose and when.
	 */
	example: Marked & { intro: string };
	/** What the visitor walks away with. */
	contents: Marked & { intro: string; rows: PitchRow[] };
	/**
	 * How it decides, as the letter band: a claim on the left with its phrase
	 * marked, the reasoning on the right, and what it refuses under it. The
	 * refusals are part of the case — turning people away is how a judgement
	 * shows it is one.
	 */
	method: Marked & { points: string[]; refusalsTitle: string; refusals: string[] };
	/** The practical doubts: what it costs, what happens to the address, how long. */
	faq: Marked & { rows: PitchRow[] };
	/** The ink close's headline and the line under it, above the second form. */
	close: Marked & { text: string };
	/**
	 * The issue where the making of this tool is told. Optional ON PURPOSE: a tool
	 * without its own issue goes without the link rather than linking to one that
	 * is merely nearby.
	 */
	issue?: { title: string; href: string };
};
