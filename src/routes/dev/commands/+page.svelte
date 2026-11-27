<script lang="ts">
	import type { SlashCommand } from '$lib/types';
	import CommandCard from '$lib/components/docs/CommandCard.svelte';
	import { runnableCommands } from '$lib/docs/commands';
	import exported from './commands.json';

	// Temporary playground: a command card for the docs, showing a Discord command's options
	// and telling required ones from optional ones. Not linked from anywhere.

	// Some of the bot's commands, as its docs bundle exports them
	const COMMANDS = runnableCommands(exported as SlashCommand[]);

	let selected = $state(0);
	const command = $derived(COMMANDS[selected]);
</script>

<svelte:head><title>Command syntax (dev)</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-8 pb-20">
	<div class="space-y-3">
		<h1 class="h3 font-display">Command card</h1>
		<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Command">
			{#each COMMANDS as c, i (c.name)}
				<button
					type="button"
					role="radio"
					aria-checked={selected === i}
					class="btn btn-sm {selected === i ? 'preset-filled-primary-500' : 'preset-tonal'}"
					onclick={() => (selected = i)}>/{c.name}</button
				>
			{/each}
		</div>
	</div>

	<!-- As it would sit in a docs page -->
	<div>
		<div class="docs prose max-w-none">
			<p>To roll, use:</p>
		</div>
		<CommandCard {command} />
		<div class="docs prose mt-5 max-w-none">
			<p>The rest of the page continues here, to see how the card sits between paragraphs.</p>
		</div>
	</div>
</div>
