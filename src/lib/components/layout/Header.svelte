<script lang="ts">
	import { DISCORD_URL, PATREON_URL } from '../..';
	import { slide } from 'svelte/transition';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';

	import { BookOpenText, ChevronDown, Orbit, Users } from '@lucide/svelte';
	import GithubIcon from '$lib/components/layout/GithubIcon.svelte';
	import DiscordIcon from '$lib/components/layout/DiscordIcon.svelte';
	import Popover from '$lib/components/ui/Popover.svelte';

	import DiscordButton from '$lib/components/layout/DiscordButton.svelte';
	import Hamburger from '$lib/components/layout/Hamburger.svelte';
	import NavButton from './NavButton.svelte';
	import NavLink from './NavLink.svelte';

	let isMenuOpen = $state(false);
	let isMoreMenuOpen = $state(false);

	afterNavigate(() => {
		isMenuOpen = false;
	});
</script>

{#snippet docs()}
	<NavButton
		href={resolve('/docs/[...path]', { path: '' })}
		title="Read the docs"
		color="preset-filled-surface-500"
		full={true}
	>
		Docs <BookOpenText size={18} />
	</NavButton>
{/snippet}

{#snippet github()}
	<NavButton
		href="https://github.com/tiltowait/inconnu"
		title="View on GitHub"
		color="preset-outlined-surface-800-200"
		full={true}
	>
		GitHub <GithubIcon />
	</NavButton>
{/snippet}

{#snippet patreon()}
	<NavButton
		href={PATREON_URL}
		title="Become a patron"
		color="preset-outlined-success-500"
		full={true}
	>
		Patreon
		<img src="/images/logos/patreon.webp" class="size-5" alt="Patreon logo" />
	</NavButton>
{/snippet}

{#snippet discord()}
	<NavButton
		href={DISCORD_URL}
		title="Join the Discord server"
		color="preset-outlined-secondary-500"
		full={true}
	>
		The Second City <DiscordIcon size={24} class="text-white" />
	</NavButton>
{/snippet}

<header class="site-header flex items-center justify-between p-4">
	<a
		href={resolve('/')}
		class="anchor text-primary-500 flex items-center gap-2 text-3xl font-bold"
		style="font-family: Avenir, Montserrat, Corbel, 'URW Gothic', source-sans-pro, sans-serif;"
	>
		<img src="/favicon.png" alt="Inconnu icon" class="h-[1em] w-auto" />
		Inconnu
	</a>

	<!-- Desktop menu -->
	<nav class="hidden items-center gap-2 sm:flex">
		<NavLink href="/characters" title="View your characters">
			Characters <Users size={18} />
		</NavLink>
		<NavLink href="/utils" title="Random utilities">
			Utilities <Orbit size={18} />
		</NavLink>
		<NavLink href="/docs" title="Read the docs">
			Docs <BookOpenText size={18} />
		</NavLink>

		<DiscordButton full={false} />

		<Popover
			bind:open={isMoreMenuOpen}
			triggerClass="btn p-1.5 rounded-full border-2 flex items-stretch border-surface-700-300 hover:brightness-125"
			contentClass="card popover-gothic w-64 p-4"
		>
			{#snippet trigger()}
				<span class="sr-only">More</span>
				<ChevronDown />
			{/snippet}
			{#snippet content()}
				<div class="flex flex-col gap-2">
					{@render discord()}
					{@render github()}
					{@render patreon()}
				</div>
			{/snippet}
		</Popover>
	</nav>
	<!-- End desktop menu -->

	<!-- Mobile menu -->
	<Hamburger bind:isMenuOpen />

	{#if isMenuOpen}
		<div
			class="bg-surface-950 border-surface-700 fixed inset-x-0 top-[4rem] z-50 border-b p-4 shadow-lg sm:hidden"
			transition:slide={{ duration: 200 }}
		>
			<nav class="flex flex-col items-end gap-4">
				<NavButton
					href={resolve('/characters')}
					title="View your characters"
					color="preset-filled-secondary-500"
					full={true}
				>
					Characters <Users size={18} />
				</NavButton>

				<NavButton
					href={resolve('/utils')}
					title="Random utilities"
					color="preset-tonal-tertiary"
					full={true}
				>
					Utilities <Orbit size={18} />
				</NavButton>

				{@render docs()}
				{@render discord()}
				{@render github()}
				{@render patreon()}
				<DiscordButton />
			</nav>
		</div>
	{/if}
	<!-- End mobile menu -->
</header>

<style>
	/* Black, with a hairline of blood along its lower edge that pools brightest at the center */
	.site-header {
		position: relative;
		background: linear-gradient(to bottom, oklch(0% 0 0 / 0.85), oklch(0% 0 0 / 0.6));
		box-shadow: 0 10px 30px -10px oklch(0% 0 0 / 0.9);
	}
	.site-header::after {
		content: '';
		position: absolute;
		inset-inline: 0;
		bottom: 0;
		height: 1px;
		background: linear-gradient(
			to right,
			transparent,
			var(--blood) 20%,
			var(--blood-bright) 50%,
			var(--blood) 80%,
			transparent
		);
		box-shadow: 0 0 8px var(--blood);
	}
</style>
