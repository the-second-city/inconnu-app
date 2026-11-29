import { expect, test } from 'vitest';

import { load } from './+layout.server';

type LoadEvent = Parameters<typeof load>[0];

/** Runs the signed-in pages' layout load at `url`, signed in or not. */
const runLoad = (url: string, signedIn: boolean) =>
	load({
		url: new URL(url, 'http://localhost'),
		parent: async () => ({ session: signedIn ? { user: { id: '222', name: 'Nadia' } } : null })
	} as unknown as LoadEvent);

test('a signed-out visitor signs in, returning to the page and its query', async () => {
	await expect(runLoad('/characters/guild/111?sort=name', false)).rejects.toMatchObject({
		status: 303,
		location: '/signin?callbackUrl=%2Fcharacters%2Fguild%2F111%3Fsort%3Dname'
	});
});

test('a signed-in visitor stays', async () => {
	await expect(runLoad('/characters', true)).resolves.toEqual({
		session: { user: { id: '222', name: 'Nadia' } }
	});
});
