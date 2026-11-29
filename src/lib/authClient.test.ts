import { beforeEach, expect, test, vi } from 'vitest';

const client = vi.hoisted(() => ({
	signIn: { social: vi.fn() },
	signOut: vi.fn()
}));

vi.mock('better-auth/svelte', () => ({ createAuthClient: () => client }));

const { signInWithDiscord, signOut, SIGN_IN_FAILED, SIGN_OUT_FAILED } =
	await import('./authClient');

beforeEach(() => {
	client.signIn.social.mockReset();
	client.signOut.mockReset();
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

test('signing in asks for Discord, coming back to the page or, on failure, to /signin', async () => {
	client.signIn.social.mockResolvedValue({ data: { url: 'https://discord.com/' }, error: null });

	expect(await signInWithDiscord('/docs?x=1')).toBeNull();
	expect(client.signIn.social).toHaveBeenCalledWith({
		provider: 'discord',
		callbackURL: '/docs?x=1',
		errorCallbackURL: '/signin?callbackUrl=%2Fdocs%3Fx%3D1'
	});
});

test.each([
	['refuses', () => client.signIn.social.mockResolvedValue({ data: null, error: { status: 403 } })],
	['is unreachable', () => client.signIn.social.mockRejectedValue(new TypeError('Failed to fetch'))]
])('signing in says it failed when Better Auth %s', async (_, fail) => {
	fail();

	expect(await signInWithDiscord('/characters')).toBe(SIGN_IN_FAILED);
});

test('signing out resolves to null once the session has ended', async () => {
	client.signOut.mockResolvedValue({ data: { success: true }, error: null });

	expect(await signOut()).toBeNull();
});

test.each([
	['refuses', () => client.signOut.mockResolvedValue({ data: null, error: { status: 500 } })],
	['is unreachable', () => client.signOut.mockRejectedValue(new TypeError('Failed to fetch'))]
])('signing out says it failed when Better Auth %s', async (_, fail) => {
	fail();

	expect(await signOut()).toBe(SIGN_OUT_FAILED);
});
