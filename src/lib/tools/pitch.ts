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
 * THE PAGE ASKS TWICE, like the home: the form stays above the fold, untouched,
 * for the convinced; the pitch is below it, and ends by sending the reader back
 * up to the same form. It disappears once there is a result — at that point the
 * result is the pitch.
 *
 * What it sells is the RESULT and the JUDGEMENT, never the tool as a product:
 * PRODUCT.md is explicit that presenting the tools as products for sale argues
 * against the site's own thesis. So the order is fixed — a real example first,
 * then how it decides, then who it is NOT for — and there is no field here for
 * testimonials, ratings or user counts, because none exist and none may be made
 * up (PRODUCT.md, «Absences future work must not fabricate»).
 */
export type ToolPitch = {
	/**
	 * The real example, said in one line above it: whose material, and when. The
	 * example itself is drawn by the page (a snippet), because every tool's result
	 * has its own shape; this is only its caption. It must be a real run on Damian's
	 * own material — never somebody else's writing republished on this site.
	 */
	example: { title: string; caption: string };
	/** What the visitor walks away with, one line each. */
	contents: string[];
	/** How it decides, including what it refuses. This is where authority is earned. */
	method: string[];
	/** Who should not use it, said plainly. Turning people away is part of the case. */
	notFor: string[];
	/** The practical doubts: what it costs, what happens to the address, how long. */
	faq: { q: string; a: string }[];
	/**
	 * The issue where the making of this tool is told. Optional ON PURPOSE: a tool
	 * without its own issue goes without the block rather than linking to one that
	 * is merely nearby.
	 */
	issue?: { title: string; href: string };
	/** The button that sends the reader back up to the form. */
	again: string;
};
