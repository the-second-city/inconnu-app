<script lang="ts">
	import { capitalize, orList } from '../../..';
	import { HandHeart, HeartCrack } from '@lucide/svelte';

	import Popover from '#lib/components/ui/Popover.svelte';

	import { remorseDice } from '#lib/rules/remorse.ts';
	import { getConstraints } from '#lib/constraints.ts';
	import type { Character } from '#lib/types.ts';

	import Empty from '#lib/components/characters/glyphs/humanity/Empty.svelte';
	import Filled from '#lib/components/characters/glyphs/humanity/Filled.svelte';
	import Stain from '#lib/components/characters/glyphs/humanity/Stain.svelte';
	import Degeneration from '#lib/components/characters/glyphs/humanity/Degeneration.svelte';
	import { CLICKABLE } from './clickable';
	import TrackerRow from './TrackerRow.svelte';
	import MenuAction from './MenuAction.svelte';
	import Stepper from '#lib/components/ui/Stepper.svelte';

	interface ComponentProps {
		character: Character;
		editing: boolean;
		// Outside edit mode, clicking Humanity offers these: Apply Stains (anyone with full access) and
		// Remorse (the owner, or a Storyteller for an SPC)
		onStain?: () => void;
		onRemorse?: () => void;
	}

	let { character = $bindable(), editing, onStain, onRemorse }: ComponentProps = $props();

	// The bot's limits, for the correction controls (so a read-only track needs none provided)
	const constraints = getConstraints();

	// The actions menu's hover text: what it offers this viewer
	const actionsTitle = $derived(
		capitalize(
			orList([...(onStain ? ['apply Stains'] : []), ...(onRemorse ? ['test Remorse'] : [])])
		)
	);

	let showControls = $state(false);
	let showActions = $state(false);
	// So neither popover reopens by itself when the mode switches back
	$effect(() => {
		if (!editing) showControls = false;
		if (editing) showActions = false;
	});

	const totalBoxes = 10;

	// Default only when missing; 0 is a valid Humanity (and Stains)
	let humanity = $derived(character.humanity ?? 7);
	let stains = $derived(character.stains ?? 0);

	let boxStates = $derived.by(() => {
		const emptyBoxes = totalBoxes - humanity;
		const stainOverflow = Math.max(0, stains - emptyBoxes);
		const normalStains = stains - stainOverflow;

		const filled = humanity - stainOverflow;
		const empty = emptyBoxes - normalStains;
		const degeneration = stainOverflow;

		return {
			filled,
			empty,
			degeneration,
			stains: normalStains
		};
	});
</script>

{#snippet boxes()}
	<div class="flex flex-wrap items-center gap-2">
		{#each Array(boxStates.filled), i (i)}
			<Filled size={20} />
		{/each}
		{#each Array(boxStates.empty), i (i)}
			<Empty size={20} />
		{/each}
		{#each Array(boxStates.degeneration), i (i)}
			<Degeneration size={20} />
		{/each}
		{#each Array(boxStates.stains), i (i)}
			<Stain size={20} />
		{/each}
	</div>
{/snippet}

{#snippet controls()}
	<div class="flex w-56 flex-col gap-3">
		<div class="font-display text-md text-center tracking-[0.02em] uppercase">Make Corrections</div>
		<!-- Each with the box it draws, as the track shows them -->
		<Stepper
			label="Humanity"
			bind:value={() => humanity, (next) => (character.humanity = next)}
			min={constraints().humanity.min}
			max={constraints().humanity.max}
		>
			{#snippet icon()}<Filled size={20} />{/snippet}
		</Stepper>
		<Stepper
			label="Stains"
			bind:value={() => stains, (next) => (character.stains = next)}
			min={constraints().stains.min}
			max={constraints().stains.max}
		>
			{#snippet icon()}<Stain size={20} />{/snippet}
		</Stepper>
	</div>
{/snippet}

{#snippet actions()}
	{@const dice = remorseDice(humanity, stains)}
	<div class="flex w-64 flex-col gap-2">
		<div class="font-display text-md text-center tracking-[0.02em] uppercase">Humanity</div>
		{#if onStain}
			<MenuAction
				icon={HeartCrack}
				label="Apply Stains"
				detail={stains >= 10
					? 'Already 10 Stains'
					: stains === 0
						? 'No Stains yet'
						: `${stains} ${stains === 1 ? 'Stain' : 'Stains'} so far`}
				badge="warning"
				disabled={stains >= 10}
				onclick={() => {
					showActions = false;
					onStain();
				}}
			/>
		{/if}
		{#if onRemorse}
			<MenuAction
				icon={HandHeart}
				label="Remorse"
				detail={stains === 0
					? 'No Stains to atone for'
					: `Roll ${dice} ${dice === 1 ? 'die' : 'dice'}`}
				badge="secondary"
				disabled={stains === 0}
				onclick={() => {
					showActions = false;
					onRemorse();
				}}
			/>
		{/if}
	</div>
{/snippet}

<TrackerRow label="Humanity" trait="Humanity" {editing} value={boxes}>
	{#if editing}
		<Popover
			bind:open={showControls}
			trigger={boxes}
			content={controls}
			triggerTitle="Correct Humanity"
			triggerClass={CLICKABLE}
			arrow
		/>
	{:else if onStain || onRemorse}
		<Popover
			bind:open={showActions}
			trigger={boxes}
			content={actions}
			triggerLabel="Humanity actions"
			triggerTitle={actionsTitle}
			triggerClass={CLICKABLE}
			arrow
		/>
	{:else}
		{@render boxes()}
	{/if}
</TrackerRow>
