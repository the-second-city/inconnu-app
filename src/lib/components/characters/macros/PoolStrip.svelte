<script lang="ts">
	import { getConstraints } from '#lib/constraints.ts';
	import { ArrowRight, X } from '@lucide/svelte';

	import type { PoolPicker } from '#lib/state/poolPicker.svelte.ts';
	import { isNumber } from '#lib/state/poolPicker.svelte.ts';
	import type { ResolvedPool } from '#lib/rules/macros.ts';
	import type { Trait } from '#lib/types.ts';
	import Stepper from '#lib/components/ui/Stepper.svelte';
	import DiceCount from './DiceCount.svelte';
	import PoolChips from './PoolChips.svelte';
	import {
		modifierLimit,
		POOL_HINT,
		formatModifier,
		missingTraits,
		modifierDetail,
		modifierMin
	} from './pool';

	interface ComponentProps {
		picker: PoolPicker;
		traits: Trait[]; // The character's, for the pool's order
		title: string; // The macro's name, or "New Macro"
		resolved: ResolvedPool; // The pool, read against the character's traits
		oncancel: () => void;
		oncontinue: () => void; // On to the macro's details
	}

	let { picker, traits, title, resolved, oncancel, oncontinue }: ComponentProps = $props();

	/** Take the focus from what the strip replaced in the panel (the Add button), which would lose it,
	 * but not from the sheet, where a trait was picked. */
	const takeFocus = (button: HTMLElement) => {
		const focused = document.activeElement;
		if (!focused || focused === document.body || focused.closest('[role="dialog"]')) button.focus();
	};

	const missing = $derived(missingTraits(resolved.terms));

	const empty = $derived(picker.picks.length === 0);
	// The number has no chip here: the modifier shows it
	const hasTraits = $derived(picker.picks.some((pick) => !isNumber(pick)));

	// The modifier's range, within the bot's limits
	const constraints = getConstraints();
	const limit = $derived(modifierLimit(constraints()));
</script>

<!--
@component
A macro's pool, collapsed to a strip while its traits are picked from the sheet: the macro's name and
the pool's dice, Continue to its details ("Skip pool" while it's empty, since a macro of
Rouse Checks alone needs none), and Cancel (✕); below, the pool's chips across the whole width (many traits wrap
there, not squeezing the buttons), and the modifier at the row's end.
-->
<div class="flex flex-col gap-1.5">
	<div class="flex items-center gap-2">
		<div class="flex min-w-0 flex-1 items-baseline gap-2">
			<span class="font-display truncate text-sm tracking-[0.04em]">{title}</span>
			{#if !empty}<DiceCount dice={resolved.dice} />{/if}
		</div>
		<button
			type="button"
			class="btn btn-sm btn-gothic btn-gothic-bone shrink-0"
			{@attach takeFocus}
			onclick={oncontinue}
		>
			<span>{empty ? 'Skip pool' : 'Continue'}</span>
			<ArrowRight size={16} />
		</button>
		<!-- At the far right, where the panel's own ✕ is -->
		<button
			type="button"
			class="btn-icon hover:preset-tonal-surface -mr-2 shrink-0"
			onclick={oncancel}
			aria-label="Cancel"
			title="Cancel"
		>
			<X size={18} />
		</button>
	</div>
	<div class="flex items-start gap-2">
		<div class="min-w-0 flex-1">
			{#if hasTraits}
				<PoolChips {picker} {traits} {missing} numbers={false} />
			{:else}
				<p class="text-surface-300 text-sm italic">{POOL_HINT}</p>
			{/if}
		</div>
		<Stepper
			compact
			label="Modifier"
			bind:value={() => picker.modifier, (value) => (picker.modifier = value)}
			min={modifierMin(picker, limit)}
			max={limit}
			detail={modifierDetail(picker.modifier)}
			format={formatModifier}
		/>
	</div>
</div>
