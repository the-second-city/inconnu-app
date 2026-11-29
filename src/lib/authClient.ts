import { createAuthClient } from 'better-auth/svelte';

/** Better Auth's browser client, at the server's `AUTH_BASE_PATH`. */
export const authClient = createAuthClient({ basePath: '/auth' });

/** What to tell the user when signing in couldn't start. */
export const SIGN_IN_FAILED = 'Signing in couldn’t start. Try again in a moment.';

/** What to tell the user when signing out failed (they're still signed in). */
export const SIGN_OUT_FAILED = 'Signing out didn’t work. Try again in a moment.';

/**
 * Sends the browser to Discord to sign in, returning to `callbackURL` afterward. If it fails (or
 * the user cancels at Discord), it comes back to `/signin`, which says so (`?error=<code>`) and
 * still returns to `callbackURL` on another try.
 *
 * Resolves to null once it's on its way, or `SIGN_IN_FAILED` if Better Auth refused (or couldn't
 * be reached), and the browser stays where it is.
 */
export const signInWithDiscord = async (callbackURL: string): Promise<string | null> => {
	try {
		const { error } = await authClient.signIn.social({
			provider: 'discord',
			callbackURL,
			errorCallbackURL: `/signin?callbackUrl=${encodeURIComponent(callbackURL)}`
		});
		if (!error) return null;
		console.error('Auth: signing in failed', error);
	} catch (err) {
		console.error('Auth: signing in failed', err);
	}
	return SIGN_IN_FAILED;
};

/** Ends the session. Resolves to null when it has, or `SIGN_OUT_FAILED`. */
export const signOut = async (): Promise<string | null> => {
	try {
		const { error } = await authClient.signOut();
		if (!error) return null;
		console.error('Auth: signing out failed', error);
	} catch (err) {
		console.error('Auth: signing out failed', err);
	}
	return SIGN_OUT_FAILED;
};
