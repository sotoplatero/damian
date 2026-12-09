/**
 * A value sealed into a URL-safe token: deflated JSON, base64url, with an HMAC
 * after it. Read back only if the signature checks out.
 *
 * THERE IS NO DATABASE, SO THE LINK IS THE STORAGE. Two things travel this way:
 * a generated tool's spec (`actionable-link.ts`) and a designed scene
 * (`/tool/scene`). Both survive a redeploy, a cold start and a second
 * serverless instance, none of which the in-memory cache used everywhere else
 * here survives.
 *
 * THE SIGNATURE IS NOT DECORATION. A token is something this site produced; an
 * unsigned one would let anybody write their own value into a URL and have our
 * server act on it (run our model, fetch an address).
 *
 * The secret: `ACTIONABLE_SECRET` if it exists, and `UNSUBSCRIBE_SECRET`
 * otherwise, which is the one already configured in production. Without either
 * nothing is sealed — an unsigned token is worse than none, and one signed with
 * a hardcoded fallback is an unsigned token with a costume on.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { env } from '$env/dynamic/private';

function secret(): string {
	return env.ACTIONABLE_SECRET || env.UNSUBSCRIBE_SECRET || '';
}

function toBase64Url(input: Buffer | string): string {
	return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Buffer {
	return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function sign(payload: string, key: string): string {
	return toBase64Url(createHmac('sha256', key).update(payload).digest());
}

/** `null` when there is no secret configured, or when the token would pass `maxLength`. */
export function seal(value: unknown, maxLength: number, tag: string): string | null {
	const key = secret();
	if (!key) {
		console.error(`[${tag}] no secret to sign with: ACTIONABLE_SECRET or UNSUBSCRIBE_SECRET`);
		return null;
	}
	const payload = toBase64Url(deflateRawSync(Buffer.from(JSON.stringify(value), 'utf8')));
	const token = `${payload}.${sign(payload, key)}`;
	if (token.length > maxLength) {
		console.error(`[${tag}] the value does not fit a token: ${token.length} characters`);
		return null;
	}
	return token;
}

/**
 * The parsed JSON inside a token, or `null`.
 *
 * `null` covers a bad signature and a mangled payload alike — deliberately the
 * same answer. Telling somebody which part of their forged token was wrong is
 * help they haven't earned. The caller still validates the shape.
 */
export function unseal(token: unknown, maxLength: number): unknown {
	if (typeof token !== 'string' || token.length > maxLength) return null;
	const key = secret();
	if (!key) return null;

	const [payload, signature] = token.split('.');
	if (!payload || !signature) return null;

	const expected = Buffer.from(sign(payload, key));
	const given = Buffer.from(signature);
	// Compare in constant time, and only when the lengths already match:
	// `timingSafeEqual` throws on a length mismatch instead of returning false.
	if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

	// Only reached once the signature checked out, so this is our own compressed
	// payload — a decompression bomb would have to be one we built ourselves.
	try {
		return JSON.parse(inflateRawSync(fromBase64Url(payload)).toString('utf8'));
	} catch {
		return null;
	}
}
