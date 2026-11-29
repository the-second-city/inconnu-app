import { getRequestEvent } from '$app/server';
import { env } from '$env/dynamic/private';
import { betterAuth } from 'better-auth';
import { sveltekitCookies } from 'better-auth/svelte-kit';

/** Where Better Auth's routes live. Auth.js's path, so Discord's redirect URI
 * (`/auth/callback/discord`) still matches. The client uses it too (`$lib/authClient`). */
export const AUTH_BASE_PATH = '/auth';

/**
 * Better Auth, stateless: there's no database, so the session lives in an encrypted cookie
 * that refreshes itself while in use (7 days without a visit signs out). Better Auth keeps users
 * in memory during sign-in, and nothing reads them afterward.
 *
 * Its user ID is its own, so the Discord ID rides along as `discordId`, mapped from the profile.
 * That needs `input: true`, which would let `/update-user` overwrite it (and so impersonate
 * anyone), so that endpoint is disabled.
 */
export const auth = betterAuth({
	basePath: AUTH_BASE_PATH,
	secret: env.BETTER_AUTH_SECRET || env.AUTH_SECRET,
	baseURL: env.BETTER_AUTH_URL || undefined,
	socialProviders: {
		discord: {
			clientId: env.AUTH_DISCORD_ID ?? '',
			clientSecret: env.AUTH_DISCORD_SECRET ?? '',
			// Only the user ID is needed, not the default "identify email"
			disableDefaultScope: true,
			scope: ['identify'],
			// Better Auth defaults to "none", which skips Discord's authorize screen for returning
			// users, and with it the choice of which Discord account to sign in with
			prompt: 'consent',
			// Fresh name and avatar on each sign-in
			overrideUserInfoOnSignIn: true,
			mapProfileToUser: (profile) => ({
				discordId: profile.id,
				// Better Auth requires an email; without the scope there's none. Never mailed
				email: `${profile.id}@discord.invalid`
			})
		}
	},
	user: {
		additionalFields: {
			discordId: { type: 'string', required: true, input: true }
		}
	},
	disabledPaths: ['/update-user'],
	// A failed sign-in (say, its callback reloaded, after its state cookie was used up) goes back
	// to the sign-in page, with `?error=<code>`, rather than Better Auth's own error page
	onAPIError: { errorURL: '/signin' },
	// The default, set so tests check it too: Better Auth skips the origin and callback URL
	// checks when it sees a test runner
	advanced: { disableOriginCheck: false },
	// Last, so cookies set by auth.api calls (the session's refresh) reach the browser
	plugins: [sveltekitCookies(getRequestEvent)]
});

/** The signed-in viewer, as the app reads it (`locals.auth()`, `page.data.session`). */
export interface AppSession {
	user: {
		id: string; // The Discord ID (a snowflake, as a string)
		name: string;
		image?: string | null;
	};
}

/** Better Auth's session as an `AppSession`, or null for none (or one without a Discord ID). */
export const toAppSession = (
	result: { user: { discordId?: string; name: string; image?: string | null } } | null
): AppSession | null => {
	const id = result?.user.discordId;
	if (!result || !id) return null;
	return { user: { id, name: result.user.name, image: result.user.image } };
};
