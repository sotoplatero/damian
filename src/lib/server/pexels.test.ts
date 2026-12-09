import { describe, expect, it } from 'vitest';
import { readPhoto } from './pexels';

const raw = {
	id: 42,
	alt: ' Broken mannequin on a dark background ',
	url: 'https://www.pexels.com/photo/broken-mannequin-42/',
	photographer: 'Ana Ruiz',
	photographer_url: 'https://www.pexels.com/@ana',
	avg_color: '#1A1B1C',
	width: 4000,
	height: 6000,
	src: { original: 'https://images.pexels.com/photos/42/pexels-photo-42.jpeg' }
};

describe('readPhoto', () => {
	it('keeps what the tool needs, trimmed', () => {
		expect(readPhoto(raw)).toEqual({
			id: 42,
			alt: 'Broken mannequin on a dark background',
			page: 'https://www.pexels.com/photo/broken-mannequin-42/',
			photographer: 'Ana Ruiz',
			photographerUrl: 'https://www.pexels.com/@ana',
			original: 'https://images.pexels.com/photos/42/pexels-photo-42.jpeg',
			color: '#1A1B1C',
			width: 4000,
			height: 6000
		});
	});

	it('drops a photo with no description: nothing could judge it', () => {
		expect(readPhoto({ ...raw, alt: '  ' })).toBeNull();
	});

	it('drops a photo whose file is not on Pexels’ image host', () => {
		expect(readPhoto({ ...raw, src: { original: 'https://elsewhere.example/a.jpg' } })).toBeNull();
		expect(readPhoto({ ...raw, src: {} })).toBeNull();
	});

	it('falls back to ink when the average colour is missing or malformed', () => {
		expect(readPhoto({ ...raw, avg_color: 'red' })?.color).toBe('#161514');
	});

	it('survives anything that is not a photo', () => {
		expect(readPhoto(null)).toBeNull();
		expect(readPhoto('x')).toBeNull();
	});
});
