import { getRequestEvent } from '$app/server';
import { env } from '$env/dynamic/private';
import { betterAuth, type BetterAuthPlugin, type Session, type User } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { sveltekitCookies } from 'better-auth/svelte-kit';

/** Where Better Auth's routes live. Auth.js's path, so Discord's redirect URI
 * (`/auth/callback/discord`) still matches. The client uses it too (`$lib/authClient`). */
export const AUTH_BASE_PATH = '/auth';

const DAY = 24 * 60 * 60; // Seconds

/** How long a session lasts without a visit (Auth.js's default, which the app had). */
export const SESSION_EXPIRES_IN = 30 * DAY;

/** How often a visit pushes the session's expiry back, at most. */
export const SESSION_UPDATE_AGE = DAY;

/**
 * Keeps a session going while it's used: once a day at most, reading it moves its expiry to
 * `expiresIn` from now. Better Auth doesn't, without a database: its stateless refresh re-signs
 * the cookie but keeps the expiry set at sign-in, so the session would end then, used or not.
 * Before `sveltekitCookies`, which passes the new cookies to the browser.
 */
const slidingSession = (): BetterAuthPlugin => ({
	id: 'sliding-session',
	hooks: {
		after: [
			{
				matcher: (ctx) => ctx.path === '/get-session',
				handler: createAuthMiddleware(async (ctx) => {
					const found = ctx.context.returned as { session?: Session; user?: User } | null;
					if (!found?.session || !found.user) return;

					const { expiresIn, updateAge } = ctx.context.sessionConfig;
					const now = Date.now();
					const remaining = new Date(found.session.expiresAt).getTime() - now;
					if (remaining > (expiresIn - updateAge) * 1000) return;

					await setSessionCookie(ctx, {
						session: {
							...found.session,
							expiresAt: new Date(now + expiresIn * 1000),
							updatedAt: new Date(now)
						},
						user: found.user
					});
				})
			}
		]
	}
});

/**
 * Better Auth, stateless: there's no database, so the session lives in an encrypted cookie
 * that lasts while in use (`slidingSession`; 30 days without a visit signs out). Without a database, Better
 * Auth keeps its users, accounts, and sessions in memory: sign-in writes them, and nothing reads
 * them afterward. Nothing clears them either, short of signing out (which drops that session) or
 * a restart, so memory grows by a session (a few hundred bytes) per sign-in. Accepted: it's small,
 * and deploys restart the process.
 *
 * Its user ID is its own, so the Discord ID rides along as `discordId`, mapped from the profile.
 * That needs `input: true`, which would let `/update-user` overwrite it (and so impersonate
 * anyone), so that endpoint is disabled.
 */
export const auth = betterAuth({
	basePath: AUTH_BASE_PATH,
	secret: env.BETTER_AUTH_SECRET || env.AUTH_SECRET,
	session: { expiresIn: SESSION_EXPIRES_IN, updateAge: SESSION_UPDATE_AGE },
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
	// `sveltekitCookies` last, so cookies set by auth.api calls (the session's refresh) reach the
	// browser
	plugins: [slidingSession(), sveltekitCookies(getRequestEvent)]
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
