<script lang="ts">
	import { page } from '$app/state';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Popover from '#lib/components/ui/Popover.svelte';
	import { LogOut } from '@lucide/svelte';
	import DiscordIcon from '#lib/components/layout/DiscordIcon.svelte';
	import { goto, refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { signInWithDiscord, signOut as endSession } from '#lib/authClient.ts';
	import { toaster } from '#lib/state/toaster.ts';
	import { signInReturn } from '#lib/state/signInReturn.svelte.ts';

	interface ComponentProps {
		full?: boolean;
	}
	let { full = true }: ComponentProps = $props();

	// Derived, since signing out (a client-side navigation) changes the session under it
	const user = $derived(page.data.session?.user);
	const userName = $derived(user?.name ?? '');
	const userImage = $derived(user?.image ?? '');

	const triggerClass = $derived(
		full
			? 'btn w-full sm:w-fit flex items-center preset-tonal-secondary hover:brightness-125'
			: 'btn flex items-center border-primary-500 rounded-full hover:brightness-125 border-2 p-0'
	);
	const avatarSize = $derived(full ? 'size-6' : 'size-9');

	// Signing in returns to the page it began on (the docs, a utility), unless the page names a
	// better place (`returnSignInTo`); from the home page, whose sign-in is the way in, it goes to
	// the character list
	const returnTo = $derived(
		signInReturn.path ??
			(page.url.pathname === '/'
				? '/characters'
				: `${page.url.pathname}${page.url.search}${page.url.hash}`)
	);

	let showLogoutButton = $state(false);

	/** Sends the browser to Discord to sign in, or says why it couldn't. */
	const signIn = async () => {
		const error = await signInWithDiscord(returnTo);
		if (error) toaster.error({ title: 'Sign-in failed', description: error });
	};

	/**
	 * Goes home, then signs out and reloads the layout's session; or says why it couldn't. Leaving
	 * comes first, since a page with unsaved changes asks first: whoever stays stays signed in.
	 */
	const signOut = async () => {
		// A function, as TypeScript would take the path for unchanged after the `goto`
		const atHome = () => page.url.pathname === '/';
		if (!atHome()) {
			await goto(resolve('/'));
			if (!atHome()) return; // They stayed
		}
		const error = await endSession();
		if (error) {
			toaster.error({ title: 'Sign-out failed', description: error });
			return;
		}
		await refreshAll();
	};
</script>

{#if user}
	<Popover
		bind:open={showLogoutButton}
		positioning={{ placement: 'bottom-end' }}
		{triggerClass}
		contentClass="card popover-gothic p-2 z-60"
	>
		{#snippet trigger()}
			{#if full}
				{userName} <Avatar src={userImage} name={userName} size={avatarSize} decorative />
			{:else}
				<Avatar src={userImage} name={userName} size={avatarSize} />
			{/if}
		{/snippet}
		{#snippet content()}
			<button class="btn preset-filled-primary-500 w-56" onclick={signOut}>
				<LogOut size={18} />
				Sign out
			</button>
		{/snippet}
	</Popover>
{:else}
	<button class="btn bg-discord text-white hover:brightness-125" onclick={signIn}>
		<DiscordIcon size={24} />
		Sign in to Discord
	</button>
{/if}
