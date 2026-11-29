import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Where `callbackUrl` asks to go, if it's a path on this site (else home). */
const returnPath = (callbackUrl: string | null): string =>
	callbackUrl?.startsWith('/') && !callbackUrl.startsWith('//') && !callbackUrl.startsWith('/\\')
		? callbackUrl
		: '/';

/**
 * A viewer who's already signed in goes on to where they were headed. A sign-in that came back
 * with an error (say, Discord's authorize page revisited with Back, whose state was used up) may
 * have signed them in anyway, so its error would mislead.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	if (await locals.auth()) {
		redirect(303, returnPath(url.searchParams.get('callbackUrl')));
	}
};
