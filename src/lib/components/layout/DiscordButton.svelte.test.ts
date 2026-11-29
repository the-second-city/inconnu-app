import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';

import { signInReturn } from '$lib/state/signInReturn.svelte';
import { navigate, page } from '$lib/testing/page.svelte';
import DiscordButton from './DiscordButton.svelte';

const signOut = vi.hoisted(() => vi.fn(async (): Promise<string | null> => null));
const signInWithDiscord = vi.hoisted(() => vi.fn(async (): Promise<string | null> => null));
const toaster = vi.hoisted(() => ({ error: vi.fn() }));
const goto = vi.hoisted(() => vi.fn());
const invalidateAll = vi.hoisted(() => vi.fn());

vi.mock('$app/state', () => import('$lib/testing/page.svelte'));
vi.mock('$app/navigation', () => ({ goto, invalidateAll }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('$lib/authClient', () => ({ signOut, signInWithDiscord }));
vi.mock('$lib/state/toaster', () => ({ toaster }));

const AVATAR = 'https://cdn.discordapp.com/avatars/222/abc.png';

/** Sign in as Nadia, with a Discord avatar unless `image` is overridden. */
const signIn = (image: string | undefined = AVATAR) => {
	page.data.session = { user: { id: '222', name: 'Nadia', image } };
};

beforeEach(() => {
	page.data.session = null;
	signOut.mockReset();
	signOut.mockResolvedValue(null);
	signInWithDiscord.mockReset();
	signInWithDiscord.mockResolvedValue(null);
	toaster.error.mockReset();
	signInReturn.path = null;
	goto.mockReset();
	invalidateAll.mockReset();
	navigate('/');
});

test.each([
	['/', '/characters'],
	['/docs/macros#creating', '/docs/macros#creating'],
	['/utils/probability?pool=5&hunger=2', '/utils/probability?pool=5&hunger=2']
])('signing in from %s returns to %s', async (from, to) => {
	const user = userEvent.setup();
	navigate(from);
	render(DiscordButton);

	await user.click(screen.getByRole('button', { name: 'Sign in to Discord' }));

	expect(signInWithDiscord).toHaveBeenCalledWith(to);
});

test('signing in returns where the page says, when it names a place', async () => {
	const user = userEvent.setup();
	navigate('/wizard/success');
	signInReturn.path = '/characters/guild/111/abc123';
	render(DiscordButton);

	await user.click(screen.getByRole('button', { name: 'Sign in to Discord' }));

	expect(signInWithDiscord).toHaveBeenCalledWith('/characters/guild/111/abc123');
});

test("shows the user's name and avatar when signed in", () => {
	signIn();
	render(DiscordButton);

	const trigger = screen.getByRole('button', { name: /Nadia/ });
	expect(trigger).toHaveTextContent('Nadia');
	// Beside the name, so screen readers skip the image rather than read the name twice
	expect(within(trigger).getByAltText('')).toHaveAttribute('src', AVATAR);
	expect(screen.queryByRole('button', { name: 'Sign in to Discord' })).not.toBeInTheDocument();
});

test('the compact button shows only the avatar', () => {
	signIn();
	render(DiscordButton, { full: false });

	expect(screen.getByAltText('Nadia')).toHaveAttribute('src', AVATAR);
	expect(screen.getByRole('button')).not.toHaveTextContent('Nadia');
});

test("falls back to the user's initial without an avatar", () => {
	signIn('');
	render(DiscordButton, { full: false });

	expect(screen.queryByAltText('Nadia')).not.toBeInTheDocument();
	expect(screen.getByRole('button')).toHaveTextContent('N');
});

test('the menu goes home, then signs out, reloading the session', async () => {
	const user = userEvent.setup();
	navigate('/docs');
	signIn();
	const order: string[] = [];
	goto.mockImplementation(async (path: string) => {
		order.push('goto');
		navigate(path);
	});
	signOut.mockImplementation(async () => {
		order.push('signOut');
		return null;
	});
	// Reloading the layout's data drops the session
	invalidateAll.mockImplementation(async () => {
		order.push('invalidateAll');
		page.data.session = null;
	});
	render(DiscordButton);

	expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
	await user.click(screen.getByRole('button', { name: /Nadia/ }));
	await user.click(await screen.findByRole('button', { name: 'Sign out' }));

	// The header shows the sign-in button at once, without a reload
	expect(await screen.findByRole('button', { name: 'Sign in to Discord' })).toBeInTheDocument();
	expect(goto).toHaveBeenCalledWith('/');
	expect(order).toEqual(['goto', 'signOut', 'invalidateAll']);
});

test('stays signed in when the page keeps them (unsaved changes)', async () => {
	const user = userEvent.setup();
	navigate('/characters/guild/111/abc123');
	signIn();
	// `beforeNavigate` cancels: `goto` resolves without leaving
	goto.mockImplementation(async () => {});
	render(DiscordButton);

	await user.click(screen.getByRole('button', { name: /Nadia/ }));
	await user.click(await screen.findByRole('button', { name: 'Sign out' }));

	await waitFor(() => expect(goto).toHaveBeenCalledWith('/'));
	expect(signOut).not.toHaveBeenCalled();
	expect(invalidateAll).not.toHaveBeenCalled();
});

test('says so when signing in couldn’t start', async () => {
	const user = userEvent.setup();
	signInWithDiscord.mockResolvedValue('Signing in couldn’t start.');
	render(DiscordButton);

	await user.click(screen.getByRole('button', { name: 'Sign in to Discord' }));

	expect(toaster.error).toHaveBeenCalledWith({
		title: 'Sign-in failed',
		description: 'Signing in couldn’t start.'
	});
});

test('stays signed in, saying so, when signing out fails', async () => {
	const user = userEvent.setup();
	signIn();
	signOut.mockResolvedValue('Signing out didn’t work.');
	render(DiscordButton);

	await user.click(screen.getByRole('button', { name: /Nadia/ }));
	await user.click(await screen.findByRole('button', { name: 'Sign out' }));

	await waitFor(() =>
		expect(toaster.error).toHaveBeenCalledWith({
			title: 'Sign-out failed',
			description: 'Signing out didn’t work.'
		})
	);
	expect(invalidateAll).not.toHaveBeenCalled();
	expect(screen.getByRole('button', { name: /Nadia/ })).toBeInTheDocument();
});
