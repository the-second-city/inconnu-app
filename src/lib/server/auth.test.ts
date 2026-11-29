import { expect, test, vi } from 'vitest';

vi.mock('$app/server', () => ({ getRequestEvent: () => undefined }));
vi.mock('$env/dynamic/private', () => ({
	env: {
		AUTH_SECRET: 'a-test-secret-that-is-long-enough-for-better-auth',
		AUTH_DISCORD_ID: 'client-id',
		AUTH_DISCORD_SECRET: 'client-secret',
		BETTER_AUTH_URL: 'http://localhost:5173'
	}
}));

const { auth, toAppSession } = await import('./auth');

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
