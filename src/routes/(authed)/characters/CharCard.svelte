<script lang="ts">
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import { EyeOff } from '@lucide/svelte';
	import { resolve } from '$app/paths';

	import type { CharacterData, Character, PublicCharacter } from '#lib/types.ts';
	import Markdown from '#lib/components/ui/Markdown.svelte';
	import { hasProfileContent } from '../../../lib';

	interface ComponentProps {
		data: CharacterData;
		showOwner: boolean;
	}

	let { data, showOwner }: ComponentProps = $props();

	// Extract character ID based on type - use $derived for reactivity
	const characterId = $derived(
		data.type === 'full'
			? (data.character as Character)._id
			: (data.character as PublicCharacter).id
	);
	const guildId = $derived(data.guild.id);

	// Determine what to show in footer
	const footerLabel = $derived(
		showOwner ? (data.owner ? data.owner.name : data.spc ? 'SPC' : 'Your Own') : data.guild.name
	);

	const footerIcon = $derived(showOwner ? (data.owner?.icon ?? null) : data.guild.icon);

	// Base card classes shared between link and div versions
	const baseCardClasses =
		'card preset-filled-surface-200-800 border-surface-300-700 divide-surface-300-700 block divide-y overflow-hidden border-[1px] shadow-md';
</script>

{#snippet cardContent()}
	<header>
		{#if data.character.profile.images.length > 0}
			<img
				src={data.character.profile.images[0]}
				class="w-full"
				alt="banner"
				loading="lazy"
				decoding="async"
			/>
		{/if}
	</header>
	<article class="space-y-1 p-3 wrap-anywhere">
		<div>
			<h3 class="h3">{data.character.name}</h3>
		</div>
		<div class="line-clamp-4 text-sm opacity-60">
			{#if data.character.profile.description}
				<Markdown content={data.character.profile.description} preview />
			{:else if data.character.profile.biography}
				<Markdown content={data.character.profile.biography} preview />
			{:else}
				<em>{data.character.name} is a total mystery ...</em>
			{/if}
		</div>
	</article>
	<footer class="bg-surface-50-950/50 flex items-center justify-end gap-2 px-4 py-2">
		<small class="opacity-60">{footerLabel}</small>
		{#if footerIcon !== null}
			<Avatar src={footerIcon} name={footerLabel} size="size-6" decorative />
		{:else if !data.spc}
			<Avatar name="icon" size="size-6">
				<EyeOff size={18} />
			</Avatar>
		{/if}
	</footer>
{/snippet}

<a
	href={resolve('/(authed)/characters/guild/[guild=snowflake]/[id=objectid]', {
		guild: guildId,
		id: characterId
	})}
	title="View/Edit {data.character.name}"
	class="{baseCardClasses} hover:scale-101 {hasProfileContent(data.character.profile)
		? ''
		: 'opacity-65'}"
	data-sveltekit-preload-data="false"
>
	{@render cardContent()}
</a>
