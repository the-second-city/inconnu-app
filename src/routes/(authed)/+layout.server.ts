import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const data = await event.parent();
	if (data.session === null) {
		// The whole URL the server sees (a hash never reaches it)
		const returnUrl = `${event.url.pathname}${event.url.search}`;
		redirect(303, `/signin?callbackUrl=${encodeURIComponent(returnUrl)}`);
	}
	return data;
};
