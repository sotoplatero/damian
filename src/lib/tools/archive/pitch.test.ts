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

	it('fills every section the page draws', () => {
		expect(PITCH.example.caption).toMatch(/Objeto Brillante/);
		for (const list of [PITCH.contents, PITCH.method, PITCH.notFor]) {
			expect(list.length).toBeGreaterThan(0);
			for (const line of list) expect(line.trim()).not.toBe('');
		}
		expect(PITCH.faq.length).toBeGreaterThan(0);
		expect(PITCH.again.trim()).not.toBe('');
	});
});
