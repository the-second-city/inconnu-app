<script lang="ts">
	import { page } from '$app/state';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import { ExternalLink } from '@lucide/svelte';

	import { onMount } from 'svelte';
	import { isHttpsUrl, parseApiDate } from '#lib';
	import type { Changelog } from '#lib/types.ts';
	import Markdown from '#lib/components/ui/Markdown.svelte';
	import DiffView from '#lib/components/ui/DiffView.svelte';
	import Meta from '#lib/components/layout/Meta.svelte';

	const changelog: Changelog = page.data.changelog;

	// History is ordered newest-first from the API
	const history = $derived(changelog.history);
	let selectedIndex = $state(0);

	const selectedEntry = $derived(history[selectedIndex]);
	const previousEntry = $derived(
		selectedIndex < history.length - 1 ? history[selectedIndex + 1] : null
	);

	const isOriginal = $derived(selectedIndex === history.length - 1);

	// The API's dates have no offset but are UTC. The server can't know the viewer's time zone, so
	// until the page mounts they show in UTC (the same text on both, so hydration matches), then in
	// the viewer's own
	let mounted = $state(false);
	onMount(() => (mounted = true));

	function formatDate(dateStr: string): string {
		const formatted = new Intl.DateTimeFormat('en-US', {
			year: 'numeric',
			month: 'short',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false,
			timeZone: mounted ? undefined : 'UTC'
		}).format(parseApiDate(dateStr));
		return mounted ? formatted : `${formatted} UTC`;
	}

	const deletionWarning = $derived.by(() => {
		if (!changelog.deletion_date) return null;
		if (parseApiDate(changelog.deletion_date) <= new Date()) return 'This post has been deleted.';
		return `This post will be deleted on ${formatDate(changelog.deletion_date)}.`;
	});
</script>

<Meta
	title="{changelog.character.name} — Rolepost History | Inconnu"
	description="Rolepost history for {changelog.character.name} in #{changelog.channel}"
/>

<h1 class="h1 font-black">Rolepost History</h1>

{#if deletionWarning}
	<div class="card preset-filled-warning-500 p-3 text-center font-semibold">
		{deletionWarning}
	</div>
{/if}

<!-- Post metadata card -->
<div class="card preset-filled-surface-300-700 p-4">
	<div class="flex flex-wrap items-center gap-4">
		<!-- Guild -->
		<div class="flex items-center gap-2">
			<Avatar
				src={changelog.guild.icon ?? undefined}
				name={changelog.guild.name}
				size="size-8"
				decorative
			/>
			<span class="font-semibold">{changelog.guild.name}</span>
		</div>

		<span class="text-surface-400 hidden sm:inline">|</span>

		<!-- Channel -->
		<span class="opacity-75">#{changelog.channel}</span>

		{#if changelog.poster}
			<span class="text-surface-400 hidden sm:inline">|</span>

			<!-- Owner -->
			<div class="flex items-center gap-2">
				<Avatar
					src={changelog.poster.icon ?? undefined}
					name={changelog.poster.name}
					size="size-8"
					decorative
				/>
				<span class="opacity-75">{changelog.poster.name}</span>
			</div>
		{/if}

		<span class="text-surface-400 hidden sm:inline">|</span>

		<!-- Character -->
		<span class="font-semibold">{changelog.character.name}</span>

		{#if changelog.url && isHttpsUrl(changelog.url)}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- external link -->
			<a
				href={changelog.url}
				target="_blank"
				rel="noopener noreferrer"
				class="btn preset-outlined-primary-500 btn-sm ml-auto hover:brightness-125"
			>
				<ExternalLink size={16} />
				Discord
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	</div>

	<hr class="border-surface-500 mx-auto my-4" />

	<!-- Revision selector -->
	<div class="flex items-center gap-3">
		<label for="revision-select" class="text-lg font-semibold whitespace-nowrap">Revision</label>
		<select
			id="revision-select"
			bind:value={selectedIndex}
			class="input input-bordered w-full border px-4 py-2"
		>
			{#each history as entry, i (i)}
				<option value={i}>
					{formatDate(entry.date)}{i === history.length - 1 ? ' (Original)' : ''}
				</option>
			{/each}
		</select>
	</div>
</div>

<!-- Content panels -->
<div class="grid gap-4 md:grid-cols-2">
	<!-- Left: selected revision content -->
	<div class="space-y-2">
		<h3 class="h3">Content</h3>
		<div class="card preset-filled-surface-300-700 p-4">
			<div class="max-w-none">
				<Markdown content={selectedEntry.content} />
			</div>
		</div>
	</div>

	<!-- Right: diff against previous revision -->
	<div class="space-y-2">
		<h3 class="h3">Changes</h3>
		<div class="card preset-filled-surface-300-700 overflow-x-auto p-4">
			{#if isOriginal}
				<p class="text-center italic opacity-60">Original post — no previous version.</p>
			{:else if previousEntry}
				<DiffView oldText={previousEntry.content} newText={selectedEntry.content} />
			{/if}
		</div>
	</div>
</div>
