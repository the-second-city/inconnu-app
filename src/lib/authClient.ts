import { createAuthClient } from 'better-auth/svelte';

/** Better Auth's browser client, at the server's `AUTH_BASE_PATH`. */
export const authClient = createAuthClient({ basePath: '/auth' });

/**
 * Sends the browser to Discord to sign in, returning to `callbackURL` afterward. If it fails (or
 * the user cancels at Discord), it comes back to `/signin`, which says so (`?error=<code>`) and
 * still returns to `callbackURL` on another try.
 */
export const signInWithDiscord = (callbackURL: string) =>
	authClient.signIn.social({
		provider: 'discord',
		callbackURL,
		errorCallbackURL: `/signin?callbackUrl=${encodeURIComponent(callbackURL)}`
	});
