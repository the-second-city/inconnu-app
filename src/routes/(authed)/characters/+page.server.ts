import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { AuthorizedUserChars } from '#lib/types.ts';
import { API_KEY, INCONNU_API_URL } from '$app/env/private';
import { fetchApi } from '#lib/server/api.ts';
import { getErrorDetail, stripLeadingArticles } from '#lib';

export const load: PageServerLoad = async ({ locals }) => {
	const session = await locals.auth();

	if (!session?.user?.id) {
		error(401, 'Authentication required');
	}

	const response = await fetchApi(
		`${INCONNU_API_URL}/characters`,
		{
			headers: {
				Authorization: `Bearer ${API_KEY}`,
				'X-Discord-User-ID': session.user.id
			}
		},
		{ failure: { label: 'Characters', unavailable: 'Your characters are unavailable right now.' } }
	);

	if (!response.ok) {
		error(response.status, await getErrorDetail(response, 'Failed to load characters'));
	}

	const userCharacters: AuthorizedUserChars = await response.json();

	// Sort guilds alphabetically, ignoring leading articles
	const sortedGuilds = userCharacters.guilds.sort((a, b) => {
		const aName = stripLeadingArticles(a.name);
		const bName = stripLeadingArticles(b.name);
		return aName.localeCompare(bName, undefined, { sensitivity: 'base' });
	});

	return {
		guilds: sortedGuilds,
		characters: userCharacters.characters
	};
};
