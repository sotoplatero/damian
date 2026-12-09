import { describe, expect, it } from 'vitest';
import { DIRECTION_IDS, designPrompt, pickDirections } from './prompt';

/** A fixed sequence instead of Math.random, so the picks can be checked. */
const sequence = (...values: number[]) => () => values.shift() ?? 0;

describe('the directions of an ask', () => {
	it('a new ask gets two different ones', () => {
		for (let i = 0; i < 50; i++) {
			const picked = pickDirections([], false, 2);
			expect(picked).toHaveLength(2);
			expect(new Set(picked).size).toBe(2);
		}
	});

	it('another canvas keeps the two on screen', () => {
		expect(pickDirections(['color', 'mov'], true, 2)).toEqual(['color', 'mov']);
	});

	it('«otras dos» never repeats one on screen', () => {
		for (let i = 0; i < 50; i++) {
			const picked = pickDirections(['color', 'mov'], false, 2);
			expect(picked.some((id) => id === 'color' || id === 'mov')).toBe(false);
			expect(new Set(picked).size).toBe(2);
		}
	});

	it('takes the position the random number points at', () => {
		expect(pickDirections([], false, 2, sequence(0, 0))).toEqual([DIRECTION_IDS[0], DIRECTION_IDS[1]]);
		expect(pickDirections([], false, 1, sequence(0.9999))).toEqual([DIRECTION_IDS[DIRECTION_IDS.length - 1]]);
	});

	it('the direction is the last word of the design brief', () => {
		expect(designPrompt('mov').trimEnd().endsWith('El movimiento lo cuenta la tipografía.')).toBe(true);
	});

	it('four directions are drawn from, and «idea» and «sistema» are not among them', () => {
		expect(DIRECTION_IDS).toEqual(['letra', 'piel', 'color', 'mov']);
	});
});
