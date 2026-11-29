<script lang="ts">
	import { page } from '$app/state';
	import { signInWithDiscord } from '$lib/authClient';
	import Meta from '$lib/components/layout/Meta.svelte';

	let returnUrl = page.url.searchParams.get('callbackUrl') || '/';

	// Set when a sign-in came back unfinished: `access_denied` when the user cancelled at Discord
	const error = $derived(page.url.searchParams.get('error'));
</script>

<Meta
	title="Sign In | Inconnu"
	description="Discord bot for Vampire: The Masquerade 5th Edition. Character sheets. Smart rolls. Profiles. Images. More."
/>

<div class="mt-8 flex w-full justify-center">
	<div class="flex flex-col items-center gap-8 text-center">
		<p class="text-3xl">Who do you think you are?</p>
		{#if error}
			<p class="text-warning-400" role="alert">
				{error === 'access_denied'
					? 'You cancelled signing in.'
					: 'Signing in didn’t finish. Try again.'}
			</p>
		{/if}
		<button
			class="btn border-primary-500 border-5 p-4 shadow-lg hover:brightness-125"
			onclick={() => signInWithDiscord(returnUrl)}
		>
			<h1 class="h1 font-black">You Must Sign In</h1>
		</button>
	</div>
</div>
