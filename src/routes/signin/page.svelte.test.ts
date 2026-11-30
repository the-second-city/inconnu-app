import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';

import { navigate } from '#lib/testing/page.svelte.ts';
import Page from './+page.svelte';

const signInWithDiscord = vi.hoisted(() => vi.fn());

vi.mock('$app/state', () => import('#lib/testing/page.svelte.ts'));
vi.mock('#lib/authClient.ts', () => ({ signInWithDiscord }));
vi.mock('$app/paths', () => import('#lib/testing/paths.ts'));

beforeEach(() => {
	signInWithDiscord.mockReset();
	signInWithDiscord.mockResolvedValue(null);
});

test('signs in, returning to the page that asked', async () => {
	const user = userEvent.setup();
	navigate('/signin?callbackUrl=%2Fcharacters');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'Sign in with Discord' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/characters');
});

test('returns home without a page to return to', async () => {
	const user = userEvent.setup();
	navigate('/signin');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'Sign in with Discord' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/');
	expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([
	['access_denied', 'Cold feet? The door’s still open.'],
	['state_mismatch', 'Something interrupted the ritual. Try again.']
])('says why a sign-in came back unfinished (%s)', (error, message) => {
	navigate(`/signin?callbackUrl=%2Fcharacters&error=${error}`);
	render(Page);

	expect(screen.getByRole('alert')).toHaveTextContent(message);
});

test.each([
	['%2Fcharacters', 'Your characters are behind this door.'],
	['%2Fcharacters%2Fguild%2F1234', 'This chronicle’s records are for its members.'],
	['%2Fdocs', 'Elysium has a guest list.']
])('says why to sign in, from where it was headed (%s)', (callbackUrl, reason) => {
	navigate(`/signin?callbackUrl=${callbackUrl}`);
	render(Page);

	expect(screen.getByRole('heading', { name: 'Who do you think you are?' })).toBeInTheDocument();
	expect(screen.getByText(reason)).toBeInTheDocument();
});

test('says so when signing in couldn’t start', async () => {
	const user = userEvent.setup();
	signInWithDiscord.mockResolvedValue('Signing in couldn’t start.');
	navigate('/signin?callbackUrl=%2Fcharacters');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'Sign in with Discord' }));

	expect(await screen.findByRole('alert')).toHaveTextContent('Signing in couldn’t start.');
});

test('returns home rather than to another site', async () => {
	const user = userEvent.setup();
	navigate('/signin?callbackUrl=https%3A%2F%2Fevil.example%2F');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'Sign in with Discord' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/');
});
