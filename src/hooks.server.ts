import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth, toAppSession, type AppSession } from '#lib/server/auth.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';

export const handle: Handle = async ({ event, resolve }) => {
	// Looked up on first use, then kept for the request, so requests that never ask cost nothing
	let session: Promise<AppSession | null> | undefined;

	event.locals.auth = () =>
		(session ??= auth.api
			.getSession({ headers: event.request.headers })
			.then(toAppSession)
			.catch((err) => {
				console.error('Auth: failed to read the session', err);
				return null;
			}));

	return svelteKitHandler({ event, resolve, auth, building });
};
