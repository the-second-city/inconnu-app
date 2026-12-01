<script lang="ts">
	import { fade } from 'svelte/transition';

	import { CirclePlus, CircleX } from '@lucide/svelte';

	import type { Trait } from '#lib/types.ts';
	import { normalize, straightenApostrophes } from '../../..';
	import { getConstraints, maxCodeUnits, nameKey, traitNameError } from '#lib/constraints.ts';
	import { getTraitOrder } from '#lib/data/trait-order.ts';

	import Card from '#lib/components/ui/Card.svelte';
	import ErrorMessage from '#lib/components/ui/ErrorMessage.svelte';
	import TraitSelector from './TraitSelector.svelte';

	interface ComponentProps {
		name: string;
		cat: string;
		traits: Trait[];
		editing: boolean;
		allowsSubtraits: boolean;
		addable?: boolean;
		addLabel?: string | null;
	}

	let {
		name,
		cat,
		traits = $bindable(),
		editing,
		allowsSubtraits,
		addable = false,
		addLabel = null
	}: ComponentProps = $props();
	// Unique per instance: several of these can show an error at once
	const uid = $props.id();
	const traitErrorId = `${uid}-trait-error`;

	const constraints = getConstraints();
	const ratings = $derived(constraints().trait_rating);

	const label = $derived(addLabel ?? cat.charAt(0).toUpperCase() + cat.slice(1));
	const placeholder = $derived(`Add new ${label} ...`);

	// Get the defined trait order for this category/subcategory (if it exists)
	const orderedTraitNames = $derived(getTraitOrder(cat, name));

	// Get indices into the main traits array for display, in the correct order
	const orderedIndices: number[] = $derived.by(() => {
		// First, find all traits of this category with their original indices
		const categoryTraits: { trait: Trait; index: number }[] = [];
		traits.forEach((trait, index) => {
			if (trait.type === cat) {
				categoryTraits.push({ trait, index });
			}
		});

		// If we have a defined order, use it to sort
		if (orderedTraitNames) {
			// Create a map from trait name to original index, by name key, as the bot matches them:
			// older characters have AnimalKen, newer ones Animal Ken
			const nameToIndex = new Map(
				categoryTraits.map((item) => [nameKey(item.trait.name), item.index])
			);

			// Return indices in the defined order, skipping any that don't exist
			return orderedTraitNames
				.map((name) => nameToIndex.get(nameKey(name)))
				.filter((idx): idx is number => idx !== undefined);
		}

		// Otherwise, return indices in original order (for custom traits, disciplines, etc.)
		return categoryTraits.map((item) => item.index);
	});

	let newTraitName = $state('');
	let normalizedTrait = $derived(normalize(straightenApostrophes(newTraitName)));
	let traitError = $derived.by(() => {
		if (normalizedTrait.length === 0) return null;
		const error = traitNameError(normalizedTrait, constraints());
		if (error) return error;

		// Trait names must be unique across all categories, not just this column. The bot compares
		// them without case or spaces, so "NightDriving" duplicates Night Driving
		const key = nameKey(normalizedTrait);
		const isDuplicate = traits.some((trait) => nameKey(trait.name) === key);
		if (isDuplicate) return 'Trait already exists';
		return null;
	});
	let invalidTrait = $derived(normalizedTrait.length === 0 || traitError !== null);

	function addTrait() {
		if (invalidTrait) return;

		// Skills default to 0, attributes to 1
		const defaultRating = cat === 'skill' ? 0 : 1;

		let trait: Trait = {
			name: normalizedTrait,
			rating: defaultRating,
			type: cat,
			subtraits: []
		};
		traits.push(trait);
		traits.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
		newTraitName = '';
	}

	/** Remove a trait the user can add (fixed ones, like attributes, stay). */
	function removeTrait(index: number) {
		traits.splice(index, 1);
	}
</script>

<Card>
	<h3
		class="h3 font-display text-primary-300 mb-2 text-base font-semibold tracking-[0.02em] uppercase"
	>
		{name}
	</h3>
	{#if orderedIndices.length > 0}
		<div class="flex flex-col gap-2">
			{#each orderedIndices as index (traits[index].name)}
				{#if editing && addable}
					<!-- The ✕ stays by the name when a long name wraps the dots onto a second line -->
					<div class="flex items-start gap-2">
						<div class="min-w-0 flex-1">
							<TraitSelector
								bind:trait={traits[index]}
								min={ratings.min}
								max={ratings.max}
								{editing}
								{allowsSubtraits}
							/>
						</div>
						<button
							type="button"
							class="hover:preset-tonal-error mt-0.5 shrink-0 rounded-full p-1"
							onclick={() => removeTrait(index)}
							aria-label="Remove {traits[index].name}"
							title="Remove {traits[index].name}"
						>
							<CircleX size={16} color="#FF0000" />
						</button>
					</div>
				{:else}
					<TraitSelector
						bind:trait={traits[index]}
						min={ratings.min}
						max={ratings.max}
						{editing}
						{allowsSubtraits}
					/>
				{/if}
			{/each}
		</div>
	{:else if !editing}
		<p class="opacity-60"><em>No traits in this category.</em></p>
	{/if}
	{#if editing && addable}
		<div class="mt-3 flex items-stretch gap-2">
			<input
				type="text"
				bind:value={newTraitName}
				onkeydown={(e) => {
					if (e.key !== 'Enter') return;
					e.preventDefault(); // Enter adds the trait; in the wizard's form, it would also submit it
					addTrait();
				}}
				{placeholder}
				aria-label="New {label}"
				maxlength={maxCodeUnits(constraints().trait_max_length)}
				class="input min-w-0 flex-1 border"
				class:text-error-500={traitError}
				class:border-error-500={traitError}
				aria-describedby={traitError ? traitErrorId : undefined}
				transition:fade={{ duration: 100 }}
			/>
			<!-- Not a submit button: the wizard renders the sheet inside its form -->
			<button
				type="button"
				class="btn preset-filled-secondary-500"
				onclick={addTrait}
				disabled={invalidTrait}
				aria-label="Add trait"
			>
				<CirclePlus />
			</button>
		</div>
		<ErrorMessage error={traitError} id={traitErrorId} />
	{/if}
</Card>
