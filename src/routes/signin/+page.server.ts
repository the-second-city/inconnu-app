import { redirect } from '@sveltejs/kit';
import { localPath } from '#lib/paths.ts';
import type { PageServerLoad } from './$types';

/**
 * A viewer who's already signed in goes on to where they were headed. A sign-in that came back
 * with an error (say, Discord's authorize page revisited with Back, whose state was used up) may
 * have signed them in anyway, so its error would mislead.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	if (await locals.auth()) {
		redirect(303, localPath(url.searchParams.get('callbackUrl')));
	}
};
