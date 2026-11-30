import { defineEnvVars } from '@sveltejs/kit/env';

/** Optional: unset (or blank) reads as `undefined`. */
const optional = (value: string | undefined) => value || undefined;

// All are read when the server starts, not inlined in the build. A variable without a `schema`
// is required: the server won't start without it
export const variables = defineEnvVars({
	API_KEY: { description: 'Inconnu API authentication key' },
	INCONNU_API_URL: { description: 'Inconnu API base URL (e.g. `http://localhost:8000`)' },
	// The session cookie's key: one of the two is needed, which Better Auth checks
	BETTER_AUTH_SECRET: {
		schema: optional,
		description: 'Encrypts the session cookie; takes precedence over `AUTH_SECRET`'
	},
	AUTH_SECRET: {
		schema: optional,
		description: 'Encrypts the session cookie, without `BETTER_AUTH_SECRET`'
	},
	BETTER_AUTH_URL: {
		schema: optional,
		description: "The site's origin, for OAuth callbacks; without it, it's taken from each request"
	},
	AUTH_DISCORD_ID: { description: 'Discord bot client ID' },
	AUTH_DISCORD_SECRET: { description: 'Discord OAuth2 secret' }
});
