import { expect, test } from 'vitest';

import { load } from './+page.server';

type LoadEvent = Parameters<typeof load>[0];

/** Runs the sign-in page's load at `url`, signed in as 222 or not. */
const runLoad = (url: string, signedIn: boolean) =>
	load({
		url: new URL(url, 'http://localhost'),
		locals: { auth: async () => (signedIn ? { user: { id: '222', name: 'Nadia' } } : null) }
	} as unknown as LoadEvent);

test('a signed-in viewer goes on to where they were headed, even after an error', async () => {
	await expect(
		runLoad('/signin?callbackUrl=%2Fcharacters&error=state_mismatch', true)
	).rejects.toMatchObject({ status: 303, location: '/characters' });
});

test('a signed-out viewer stays to sign in', async () => {
	await expect(runLoad('/signin?callbackUrl=%2Fcharacters', false)).resolves.toBeUndefined();
});

test.each([
	['%2Fcharacters', '/characters'],
	['', '/'],
	['https%3A%2F%2Fevil.example%2F', '/'],
	['%2F%2Fevil.example%2F', '/'],
	['%2F%5Cevil.example%2F', '/'],
	// Browsers strip the tab, reading it as //evil.example
	['%2F%09%2Fevil.example', '/'],
	// Dot segments resolve away, leaving //evil.example
	['%2F..%2F%2Fevil.example', '/']
])(
	'a signed-in viewer returns to callbackUrl=%s only on this site (%s)',
	async (callbackUrl, path) => {
		await expect(runLoad(`/signin?callbackUrl=${callbackUrl}`, true)).rejects.toMatchObject({
			status: 303,
			location: path
		});
	}
);
