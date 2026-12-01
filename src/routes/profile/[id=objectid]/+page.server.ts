import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { API_KEY, INCONNU_API_URL } from '$app/env/private';
import { fetchApi } from '#lib/server/api.ts';
import type { CharacterData } from '#lib/types.ts';

export const load: PageServerLoad = async ({ params }) => {
	const { id } = params;

	if (!id) {
		error(400, 'Character ID is required');
	}

	const response = await fetchApi(
		`${INCONNU_API_URL}/characters/profile/${encodeURIComponent(id)}`,
		{
			headers: {
				Authorization: `Bearer ${API_KEY}`
			}
		},
		{ failure: { label: 'Profile', unavailable: 'This profile is unavailable right now.' } }
	);

	if (!response.ok) {
		if (response.status === 404) {
			error(404, 'Character profile not found');
		}
		error(response.status, 'Failed to load character profile');
	}

	const characterData: CharacterData = await response.json();
	return { characterData };
};
