import { describe, it, expect } from 'vitest';
import { EXAMPLE, PITCH } from './pitch';

describe('the archive pitch', () => {
	/**
	 * The example is computed, not typed, so a change to the ranking moves it. That
	 * is the point — but an example that came out empty would leave the pitch
	 * showing «nada se despega» as its sales argument, and nobody would notice.
	 */
	it('has a real example with standouts in it', () => {
		expect(EXAMPLE.analysis).not.toBeNull();
		expect(EXAMPLE.analysis.standouts.length).toBeGreaterThan(0);
		expect(EXAMPLE.analysis.standouts[0].post.title).toMatch(/\$3,000\/mes/);
		expect(EXAMPLE.origin).toBe('https://sotoplatero.substack.com');
	});

	it('fills every band the page draws', () => {
		expect(PITCH.example.intro).toMatch(/Objeto Brillante/);
		for (const list of [PITCH.method.points, PITCH.method.refusals]) {
			expect(list.length).toBeGreaterThan(0);
			for (const line of list) expect(line.trim()).not.toBe('');
		}
		for (const rows of [PITCH.contents.rows, PITCH.faq.rows]) {
			expect(rows.length).toBeGreaterThan(0);
			for (const row of rows) expect(row.name && row.text).toBeTruthy();
		}
	});

	/**
	 * A mark that isn't a fragment of its title paints the title plain — the
	 * right failure, but a silent one: every band would lose its only colour and
	 * nobody would see why. Same invariant `resources/list.test.ts` pins.
	 */
	it('marks a real fragment of every headline', () => {
		for (const band of [PITCH.example, PITCH.contents, PITCH.method, PITCH.faq, PITCH.close]) {
			expect(band.title).toContain(band.mark);
		}
	});
});
