import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';

import { navigate } from '$lib/testing/page.svelte';
import Page from './+page.svelte';

const signInWithDiscord = vi.hoisted(() => vi.fn());

vi.mock('$app/state', () => import('$lib/testing/page.svelte'));
vi.mock('$lib/authClient', () => ({ signInWithDiscord }));

beforeEach(() => {
	signInWithDiscord.mockReset();
});

test('signs in, returning to the page that asked', async () => {
	const user = userEvent.setup();
	navigate('/signin?callbackUrl=%2Fcharacters');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'You Must Sign In' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/characters');
});

test('returns home without a page to return to', async () => {
	const user = userEvent.setup();
	navigate('/signin');
	render(Page);

	await user.click(screen.getByRole('button', { name: 'You Must Sign In' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/');
	expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([
	['access_denied', 'You cancelled signing in.'],
	['state_mismatch', 'Signing in didn’t finish. Try again.']
])('says why a sign-in came back unfinished (%s)', (error, message) => {
	navigate(`/signin?callbackUrl=%2Fcharacters&error=${error}`);
	render(Page);

	expect(screen.getByRole('alert')).toHaveTextContent(message);
});
