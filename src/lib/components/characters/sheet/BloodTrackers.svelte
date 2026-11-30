<script lang="ts">
	import { capitalize, orList } from '../../..';
	import { untrack } from 'svelte';
	import { Droplets, Flame, Mouth } from '@lucide/svelte';

	import { frenzyPool } from '#lib/rules/frenzy.ts';
	import { bloodPotency } from '#lib/rules/vampire.ts';
	import { getConstraints } from '#lib/constraints.ts';
	import { getPoolPicker } from '#lib/state/poolPicker.svelte.ts';
	import type { Character } from '#lib/types.ts';

	import Card from '#lib/components/ui/Card.svelte';
	import EmptyHunger from '#lib/components/characters/glyphs/hunger/Empty.svelte';
	import FilledHunger from '#lib/components/characters/glyphs/hunger/Filled.svelte';
	import MenuAction from './MenuAction.svelte';
	import PipSelector, { type PipState } from './PipSelector.svelte';
	import Popover from '#lib/components/ui/Popover.svelte';
	import { CLICKABLE } from './clickable';
	import TrackerRow from './TrackerRow.svelte';

	interface ComponentProps {
		character: Character;
		editing?: boolean;
		// Outside edit mode, clicking Hunger offers these (the owner, or a Storyteller for an SPC)
		onRouse?: () => void;
		onSlake?: () => void;
		onFrenzy?: () => void; // Likewise, clicking Frenzy (below Hunger) opens the frenzy test
	}

	let {
		character = $bindable(),
		editing = false,
		onRouse,
		onSlake,
		onFrenzy
	}: ComponentProps = $props();

	// While a pool is being picked, Hunger and Frenzy are only to look at
	const picker = getPoolPicker();
	const picking = $derived(picker?.active === true);

	// The dice to resist frenzy with, before any penalty or bonus
	const resistDice = $derived(frenzyPool(character).total);

	// The Hunger menu's hover text: what it offers this viewer
	const hungerTitle = $derived(
		capitalize(orList([...(onRouse ? ['Rouse'] : []), ...(onSlake ? ['slake'] : [])]))
	);

	let showHungerMenu = $state(false);
	// So the menu doesn't reopen by itself when edit mode, or picking, ends
	$effect(() => {
		if (editing || picking) showHungerMenu = false;
	});

	/** Close the Hunger menu, then run an action from it. */
	const hunger = $derived(character.hunger ?? 0);

	const fromMenu = (action: (() => void) | undefined) => () => {
		showHungerMenu = false;
		action?.();
	};

	// The bot's ranges for the splat. Only vampires and thin-bloods have them (and this card)
	const constraints = getConstraints();
	const potencyRange = $derived(constraints().potency[character.splat] ?? { min: 0, max: 0 });
	const hungerRange = $derived(constraints().hunger[character.splat] ?? { min: 0, max: 0 });

	// The bot's ranges, but vampires other than thin-bloods start at 1, like the wizard. Discord can
	// set a vampire to 0, which the bot keeps as long as it isn't changed, so a vampire can return to
	// its recorded value. (The sheet is rebuilt for each new character copy, so this is the saved
	// value.)
	const recordedPotency = untrack(() => bloodPotency(character));
	const isThinBlood = $derived(character.splat === 'thin-blood');
	const minBloodPotency = $derived(
		isThinBlood ? potencyRange.min : Math.min(Math.max(1, potencyRange.min), recordedPotency)
	);
	const maxBloodPotency = $derived(potencyRange.max);
</script>

{#snippet potencyPip({ filled, preview }: PipState)}
	<div
		class="h-3 w-3 rounded-full border-2 transition-colors"
		class:bg-red-500={filled || preview}
		class:border-red-500={filled || preview}
		class:border-red-300={!filled && !preview}
		class:opacity-50={preview}
	></div>
{/snippet}

{#snippet hungerPip({ filled, preview }: PipState)}
	{#if filled || preview}
		<span class:opacity-50={preview}><FilledHunger size={20} /></span>
	{:else}
		<EmptyHunger size={20} />
	{/if}
{/snippet}

<Card alignment="center" extraClasses="px-2 h-full justify-center">
	<div class="grid grid-cols-[120px_1fr] items-center gap-2">
		<!-- A pool rolls it as Potency, the bot's name -->
		{#snippet potencyPips()}
			<PipSelector
				label="Blood Potency"
				rating={bloodPotency(character)}
				max={maxBloodPotency}
				editing={false}
				pip={potencyPip}
			/>
		{/snippet}
		<TrackerRow
			label="Blood Potency"
			trait="Potency"
			{editing}
			value={potencyPips}
			class="items-center"
		>
			<!-- The API sends `potency`; `blood_potency` is the wizard's name for it -->
			<PipSelector
				label="Blood Potency"
				bind:rating={() => bloodPotency(character), (value) => (character.potency = value)}
				min={minBloodPotency}
				max={maxBloodPotency}
				{editing}
				pip={potencyPip}
			/>
		</TrackerRow>

		<div>Hunger</div>
		{#snippet hungerPips()}
			<PipSelector
				label="Hunger"
				bind:rating={() => character.hunger ?? 0, (value) => (character.hunger = value)}
				min={hungerRange.min}
				max={hungerRange.max}
				{editing}
				pip={hungerPip}
			/>
		{/snippet}
		{#snippet hungerMenu()}
			<div class="flex w-64 flex-col gap-2">
				<div class="font-display text-md text-center tracking-[0.02em] uppercase">Hunger</div>
				{#if onRouse}
					<MenuAction
						icon={Droplets}
						label="Rouse"
						detail={hunger >= 5 ? 'At Hunger 5, calls for a frenzy test' : 'Hunger may rise'}
						badge={hunger >= 5 ? 'warning' : 'primary'}
						onclick={fromMenu(onRouse)}
					/>
				{/if}
				{#if onSlake}
					<MenuAction
						icon={Mouth}
						label="Slake"
						detail={hunger === 0 ? 'No Hunger to slake' : 'Feed to lower Hunger'}
						badge="secondary"
						disabled={hunger === 0}
						onclick={fromMenu(onSlake)}
					/>
				{/if}
			</div>
		{/snippet}
		{#if (onRouse || onSlake) && !editing && !picking}
			<!-- Outside edit mode (and picking), the drops open the Hunger menu -->
			<Popover
				bind:open={showHungerMenu}
				trigger={hungerPips}
				content={hungerMenu}
				triggerLabel="Hunger actions"
				triggerTitle={hungerTitle}
				triggerClass={CLICKABLE}
				arrow
			/>
		{:else}
			{@render hungerPips()}
		{/if}

		{#if onFrenzy && !editing}
			<div>Frenzy</div>
			{#snippet frenzy()}
				<Flame size={16} class="text-primary-500" aria-hidden="true" />
				Resist with {resistDice}
				{resistDice === 1 ? 'die' : 'dice'}
			{/snippet}
			{#if picking}
				<div class="flex items-center gap-1.5">{@render frenzy()}</div>
			{:else}
				<button
					type="button"
					class={[CLICKABLE, 'flex items-center gap-1.5 text-left']}
					title="Test for frenzy"
					onclick={onFrenzy}
				>
					{@render frenzy()}
				</button>
			{/if}
		{/if}
	</div>
</Card>
