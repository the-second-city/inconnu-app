import { afterEach, expect, test, vi } from 'vitest';

vi.mock('$app/server', () => ({ getRequestEvent: () => undefined }));
vi.mock('$app/env/private', () => ({
	BETTER_AUTH_SECRET: undefined,
	AUTH_SECRET: 'a-test-secret-that-is-long-enough-for-better-auth',
	AUTH_DISCORD_ID: 'client-id',
	AUTH_DISCORD_SECRET: 'client-secret',
	BETTER_AUTH_URL: 'http://localhost:5173'
}));

const { auth, BROWSER_AUTH_PATHS, toAppSession } = await import('./auth');

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const DAY_MS = 24 * 60 * 60 * 1000;

/** A browser's cookies: what it has, and what a response's `Set-Cookie` headers change. */
class CookieJar {
	private cookies = new Map<string, string>();

	/** Applies a response's cookies (an empty value or `Max-Age=0` removes one). */
	take(response: Response): void {
		for (const cookie of response.headers.getSetCookie()) {
			const [pair, ...attributes] = cookie.split(';');
			const [name, ...value] = pair.split('=');
			const removed = attributes.some((a) => a.trim().toLowerCase() === 'max-age=0');
			if (removed || value.join('=') === '') this.cookies.delete(name.trim());
			else this.cookies.set(name.trim(), value.join('='));
		}
	}

	/** The `Cookie` header to send. */
	get header(): string {
		return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
	}
}

/** Signs in through Discord (stubbed) as Discord user 222, returning the browser's cookies. */
const signIn = async (): Promise<CookieJar> => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input instanceof Request ? input.url : input);
			const body = url.includes('/oauth2/token')
				? { access_token: 'token', token_type: 'Bearer', expires_in: 604800 }
				: { id: '222', username: 'nadia', global_name: 'Nadia', avatar: null, discriminator: '0' };
			return Response.json(body);
		})
	);
	const jar = new CookieJar();
	const start = await auth.handler(
		post('/sign-in/social', { provider: 'discord', callbackURL: '/characters' })
	);
	jar.take(start);
	const state = new URL((await start.json()).url).searchParams.get('state');

	const callback = await auth.handler(
		new Request(`http://localhost:5173/auth/callback/discord?code=abc&state=${state}`, {
			headers: { Cookie: jar.header }
		})
	);
	expect(callback.headers.get('Location')).toBe('/characters');
	jar.take(callback);
	return jar;
};

/** Visits the site with the browser's cookies, keeping what it sets; the session, or null. */
const visit = async (jar: CookieJar) => {
	const response = await auth.handler(
		new Request('http://localhost:5173/auth/get-session', { headers: { Cookie: jar.header } })
	);
	jar.take(response);
	return toAppSession(await response.json());
};

/** A POST to one of Better Auth's endpoints, as the browser would send it. */
const post = (path: string, body: object): Request =>
	new Request(`http://localhost:5173/auth${path}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
		body: JSON.stringify(body)
	});

test('the Discord ID becomes the session user ID', () => {
	const session = toAppSession({
		user: { discordId: '222', name: 'Nadia', image: 'https://cdn.discordapp.com/a.png' }
	});

	expect(session).toEqual({
		user: { id: '222', name: 'Nadia', image: 'https://cdn.discordapp.com/a.png' }
	});
});

test.each([
	['no session', null],
	['a session without a Discord ID', { user: { name: 'Nadia' } }]
])('%s is signed out', (_, result) => {
	expect(toAppSession(result)).toBeNull();
});

test("users can't update themselves, which would let them change their Discord ID", async () => {
	const response = await auth.handler(post('/update-user', { discordId: '333' }));

	expect(response.status).toBe(404);
});

test('signing in asks Discord only for the user ID, on its authorize screen, returning to the auth callback', async () => {
	const response = await auth.handler(
		post('/sign-in/social', { provider: 'discord', callbackURL: '/characters' })
	);
	const { url } = await response.json();
	const authorize = new URL(url);

	expect(authorize.origin).toBe('https://discord.com');
	expect(authorize.searchParams.get('scope')).toBe('identify');
	// Never skipped, so users can pick which Discord account to sign in with
	expect(authorize.searchParams.get('prompt')).toBe('consent');
	expect(authorize.searchParams.get('redirect_uri')).toBe(
		'http://localhost:5173/auth/callback/discord'
	);
});

test('signing in refuses to return to another site', async () => {
	const response = await auth.handler(
		post('/sign-in/social', { provider: 'discord', callbackURL: 'https://evil.example/' })
	);

	expect(response.ok).toBe(false);
});

test('a callback whose state cookie is gone (say, reloaded) goes back to the sign-in page', async () => {
	const response = await auth.handler(
		new Request('http://localhost:5173/auth/callback/discord?code=abc&state=xyz')
	);

	expect(response.status).toBe(302);
	expect(response.headers.get('Location')).toBe('/signin?error=state_mismatch');
});

test('cancelling at Discord goes back to the sign-in page, still returning where it was going', async () => {
	const response = await auth.handler(
		post('/sign-in/social', {
			provider: 'discord',
			callbackURL: '/characters',
			errorCallbackURL: '/signin?callbackUrl=%2Fcharacters'
		})
	);
	const state = new URL((await response.json()).url).searchParams.get('state');
	const cookie = response.headers
		.getSetCookie()
		.map((c) => c.split(';')[0])
		.join('; ');

	// What Discord sends back when the user presses Cancel
	const callback = await auth.handler(
		new Request(`http://localhost:5173/auth/callback/discord?error=access_denied&state=${state}`, {
			headers: { Cookie: cookie }
		})
	);

	expect(callback.status).toBe(302);
	expect(callback.headers.get('Location')).toBe(
		'/signin?callbackUrl=%2Fcharacters&error=access_denied'
	);
});

test('signing in through Discord gives a session for the Discord user', async () => {
	const jar = await signIn();

	expect(await visit(jar)).toEqual({
		user: { id: '222', name: 'Nadia', image: 'https://cdn.discordapp.com/embed/avatars/0.png' }
	});
});

test('a session lasts while used, past 30 days from signing in', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
	const jar = await signIn();

	// A visit every few days, for twice the session's length
	for (let day = 5; day <= 60; day += 5) {
		vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime() + day * DAY_MS);
		expect(await visit(jar), `day ${day}`).not.toBeNull();
	}
});

test('a session ends after 30 days without a visit', async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
	const jar = await signIn();

	vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime() + 29 * DAY_MS);
	expect(await visit(jar)).not.toBeNull();

	vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime() + 60 * DAY_MS);
	expect(await visit(jar)).toBeNull();
});

test.each([
	['GET', '/list-sessions'],
	['GET', '/list-accounts'],
	['POST', '/link-social'],
	['POST', '/unlink-account'],
	['POST', '/get-access-token'],
	['POST', '/refresh-token'],
	['GET', '/account-info'],
	['POST', '/revoke-sessions'],
	['POST', '/sign-in/email'],
	['POST', '/sign-up/email'],
	['GET', '/ok'],
	['GET', '/error'],
	// Other spellings of the routes the browser may use
	['GET', '/get-session/'],
	['GET', '//get-session'],
	['GET', '/Get-Session'],
	['GET', '/%67et-session']
])("signed in, the browser can't reach %s %s", async (method, path) => {
	const jar = await signIn();

	const response = await auth.handler(
		new Request(`http://localhost:5173/auth${path}`, {
			method,
			headers: {
				Cookie: jar.header,
				Origin: 'http://localhost:5173',
				...(method === 'POST' ? { 'Content-Type': 'application/json' } : {})
			},
			body: method === 'POST' ? JSON.stringify({ provider: 'discord' }) : undefined
		})
	);

	expect(response.status).toBe(404);
});

test('the browser reaches only the routes it uses', () => {
	expect([...BROWSER_AUTH_PATHS].sort()).toEqual([
		'/callback/discord',
		'/get-session',
		'/sign-in/social',
		'/sign-out'
	]);
});

test('signing out ends the session', async () => {
	const jar = await signIn();

	const response = await auth.handler(
		new Request('http://localhost:5173/auth/sign-out', {
			method: 'POST',
			headers: { Cookie: jar.header, Origin: 'http://localhost:5173' }
		})
	);
	jar.take(response);

	expect(response.status).toBe(200);
	expect(await visit(jar)).toBeNull();
});
