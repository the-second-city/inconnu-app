<script lang="ts">
	import { page } from '$app/state';
	import { signInWithDiscord } from '#lib/authClient.ts';
	import { localPath } from '#lib/paths.ts';
	import Ankh from '#lib/components/layout/Ankh.svelte';
	import Meta from '#lib/components/layout/Meta.svelte';
	import Warning from '#lib/components/ui/Warning.svelte';
	import DiscordIcon from '#lib/components/layout/DiscordIcon.svelte';
	import { DoorOpen } from '@lucide/svelte';

	// Only a path on this site, as Better Auth would refuse any other
	const returnUrl = $derived(localPath(page.url.searchParams.get('callbackUrl')));

	// Why they're here, from where they were headed
	const reason = $derived(
		returnUrl.startsWith('/characters/guild/')
			? 'This chronicle’s records are for its members.'
			: returnUrl.startsWith('/characters')
				? 'Your characters are behind this door.'
				: 'Elysium has a guest list.'
	);

	// Set when a sign-in came back unfinished: `access_denied` when the user cancelled at Discord
	const error = $derived(page.url.searchParams.get('error'));

	// Why signing in couldn't start, from this page's button
	let startError: string | null = $state(null);

	const signIn = async () => {
		startError = await signInWithDiscord(returnUrl);
	};
</script>

<Meta
	title="Sign In | Inconnu"
	description="Discord bot for Vampire: The Masquerade 5th Edition. Character sheets. Smart rolls. Profiles. Images. More."
/>

<div class="mt-12 flex w-full justify-center px-2">
	<div
		class="panel-gothic flex w-full max-w-lg flex-col items-center gap-6 rounded-md p-8 text-center"
	>
		<div class="heading-ornate w-4/5" role="separator">
			<Ankh size={18} class="text-primary-500" />
		</div>
		<div class="flex flex-col gap-2">
			<h1 class="h3 font-display tracking-[0.02em] text-balance">Who do you think you are?</h1>
			<p class="text-surface-200 text-lg">{reason}</p>
		</div>

		{#if startError || error}
			<div class="w-full text-left">
				<Warning icon={DoorOpen} role="alert">
					{startError ??
						(error === 'access_denied'
							? 'Cold feet? The door’s still open.'
							: 'Something interrupted the ritual. Try again.')}
				</Warning>
			</div>
		{/if}

		<button class="btn btn-lg btn-gothic btn-gothic-blood w-full" onclick={signIn}>
			<DiscordIcon size={24} />
			Sign in with Discord
		</button>

		<p class="text-surface-300 text-sm text-balance">
			We learn your Discord name and avatar. Not your email, not your servers, not your sins.
		</p>
	</div>
</div>
