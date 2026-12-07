import { describe, expect, it } from 'vitest';
import { readArchivePage } from './archive-api';

describe('readArchivePage', () => {
	it('reads the current shape, cursor included', () => {
		expect(readArchivePage({ posts: [{ slug: 'a' }], nextCursor: 'eyJ9' })).toEqual({
			posts: [{ slug: 'a' }],
			nextCursor: 'eyJ9',
			paging: 'cursor'
		});
	});

	it('treats a null cursor as the last page', () => {
		expect(readArchivePage({ posts: [], nextCursor: null })?.nextCursor).toBeNull();
	});

	it('still reads the old bare array, paged by offset', () => {
		expect(readArchivePage([{ slug: 'a' }])).toEqual({
			posts: [{ slug: 'a' }],
			nextCursor: null,
			paging: 'offset'
		});
	});

	it('refuses an error answer instead of reading it as an empty archive', () => {
		expect(readArchivePage({ errors: [{ param: 'offset', msg: 'Invalid value' }] })).toBeNull();
		expect(readArchivePage('<html>')).toBeNull();
		expect(readArchivePage(null)).toBeNull();
	});
});
