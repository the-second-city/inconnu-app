<script lang="ts">
	import type { SlashCommand } from '$lib/types';
	import { runnableCommands } from '$lib/docs/commands';
	import { copyExamples, exampleHtml, parseExample } from '$lib/docs/examples';
	import exported from './commands.json';

	// Temporary playground: the docs' example commands, as the docs draw ```example blocks. Not linked from anywhere.

	// Some of the bot's commands, as its docs bundle exports them
	const COMMANDS = new Map(runnableCommands(exported as SlashCommand[]).map((c) => [c.name, c]));

	// Examples from the docs, each with the tip's text above it
	const EXAMPLES: [string, string][] = [
		[
			'A hunting macro with a Difficulty of 3:',
			'/macro create name:hunt pool:resolve+medicine hunger:Yes difficulty:3 hunt:Yes comment:Nadea hunts mortuaries for fresh bodies'
		],
		[
			'A Toughness macro that only Rouses:',
			'/macro create name:toughness pool:0 hunger:Yes difficulty:0 rouses:1 reroll_rouses:Yes comment:Toughness'
		],
		['Roll a macro with one fewer die, at Hunger 4:', '/vm syntax:hunt-2 hunger 4'],
		[
			'Roll with your current Hunger:',
			'/roll pool:resolve + academics + 1 hunger:Use Current difficulty:4'
		],
		['The syntax:', '/roll pool:<POOL> hunger:<HUNGER> difficulty:<DIFFICULTY>'],
		[
			'Add several Traits at once:',
			'/traits add traits:Oblivion=4; Fortitude=2; Night Driving=2 character:Nadea'
		],
		[
			'Rename a Trait:',
			'/traits rename trait:Night Driving new_name:Getaway Driving character:Nadea'
		],
		['The syntax:', '/specialties add specialties:<TRAIT1>=<SPEC1>, [SPEC2], ...; [TRAIT2]=...'],
		['Update several trackers:', '/character update parameters:sh+2 ah=1 stains+1 character:Nadea'],
		['Change a macro:', '/macro update macro:hunt parameters:hunt=yes difficulty=4'],
		['Ignore Impairment:', '/vr syntax:wits+awareness impairment_category:Ignore']
	];

	let width = $state(48);
</script>

<svelte:head><title>Command examples (dev)</title></svelte:head>

<div class="mx-auto space-y-6 pb-20" style:max-width="{width}rem">
	<div class="space-y-3">
		<h1 class="h3 font-display">Command examples</h1>
		<label class="flex items-center gap-3 text-sm">
			Width
			<input type="range" min="20" max="48" bind:value={width} class="w-48" />
			{width}rem
		</label>
	</div>

	<div class="docs prose max-w-none" {@attach copyExamples}>
		{#each EXAMPLES as [intro, text], i (i)}
			{@const example = parseExample(text, COMMANDS)}
			<div
				class="docs-alert rounded-r-base border-success-500 bg-success-500/10 border-l-4 px-4 py-3"
				role="note"
				aria-label="Tip"
			>
				<p><strong>Example:</strong> {intro}</p>
				{#if example}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html exampleHtml(example)}
				{:else}
					<pre>{text}</pre>
					<p class="text-error-400 text-sm">Didn't parse</p>
				{/if}
			</div>
		{/each}
	</div>
</div>
