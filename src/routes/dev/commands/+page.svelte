<script lang="ts">
	import { ChevronDown } from '@lucide/svelte';
	import { slide, type TransitionConfig } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';

	// Temporary playground: a command card for the docs, showing a Discord command's options
	// and telling required ones from optional ones. Not linked from anywhere.

	/** One option of a slash command. */
	interface Opt {
		name: string;
		required: boolean;
		description: string;
	}

	/** A slash command and its options, required first. */
	interface Command {
		name: string;
		description: string;
		options: Opt[];
	}

	/** An option, as the bot's `@option` declares it. */
	const opt = (name: string, required: boolean, description: string): Opt => ({
		name,
		required,
		description
	});

	// From the bot's src/interface/gameplay.py and src/inconnu/options.py, in Discord's order
	// (required first)
	const COMMANDS: Command[] = [
		{
			name: 'roll',
			description: 'Roll the dice!',
			options: [
				opt('pool', true, "May be Attribute+Skill or a raw number. Can surge by adding '+ Surge'"),
				opt('hunger', true, "The character's Hunger level"),
				opt('difficulty', true, 'The target number of successes required'),
				opt('comment', false, 'A comment to display with the roll'),
				opt('character', false, 'The character to use'),
				opt('player', false, "The character's owner (Storyteller only)"),
				opt(
					'impairment_category',
					false,
					"Change the roll's Impairment category, or ignore Impairment"
				),
				opt('dice', false, 'Show or hide the dice from others')
			]
		},
		{
			name: 'rouse',
			description: 'Perform a Rouse Check.',
			options: [
				opt('count', false, 'The number of Rouse checks to make'),
				opt('reroll', false, 'Whether to re-roll failures'),
				opt('purpose', false, 'The reason for the check'),
				opt('character', false, 'The character to Rouse')
			]
		},
		{
			name: 'frenzy',
			description: 'Perform a frenzy check.',
			options: [
				opt('difficulty', true, 'The frenzy difficulty'),
				opt('penalty', false, 'A dice penalty to apply to the roll'),
				opt('bonus', false, 'A dice bonus to apply to the roll'),
				opt('character', false, 'The frenzying character')
			]
		}
	];

	let selected = $state(0);
	const command = $derived(COMMANDS[selected]);
	const required = $derived(command.options.filter((o) => o.required));
	const optional = $derived(command.options.filter((o) => !o.required));
	// The longest name, which an unseen row holds, so the name column doesn't change width as
	// the optional options unfold
	const longest = $derived(
		command.options.reduce((a, b) => (b.name.length > a.name.length ? b : a)).name
	);

	// The optional options show when asked for, or always for a command with nothing required
	let expanded = $state(false);
	const showOptional = $derived(expanded || required.length === 0);
	const duration = $derived(prefersReducedMotion.current ? 0 : 260);
	// Each row starts a beat after the one before it (the last first, on closing)
	const STAGGER = 35;

	/** A row unfolding: its height opens as it fades in and drops into place. */
	const unfold = (node: Element, { delay }: { delay: number }): TransitionConfig => {
		const open = slide(node, { duration, easing: cubicOut });
		return {
			delay: duration ? delay : 0,
			duration,
			easing: cubicOut,
			css: (t, u) => {
				// Fade in over the last two thirds, once there's room to see it
				const opacity = Math.max(0, (t - 0.33) / 0.67);
				return `${open.css?.(t, u) ?? ''}; opacity: ${opacity}; translate: 0 ${-u * 0.5}rem;`;
			}
		};
	};

	/** A name split after its underscores, so it can wrap there and nowhere else. */
	const nameParts = (name: string): string[] => name.split(/(?<=_)/);
</script>

{#snippet name(text: string)}{#each nameParts(text) as part, i (i)}{#if i}<wbr
			/>{/if}{part}{/each}{/snippet}

{#snippet cells(o: Opt)}
	<span class="pill" data-required={o.required || undefined}>{@render name(o.name)}</span>
	<span class="description">{o.description}</span>
{/snippet}

{#snippet row(o: Opt)}
	<li>{@render cells(o)}</li>
{/snippet}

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
					onclick={() => {
						selected = i;
						expanded = false;
					}}>/{c.name}</button
				>
			{/each}
		</div>
	</div>

	<!-- As it would sit in a docs page -->
	<div>
		<div class="docs prose max-w-none">
			<p>To roll, use:</p>
		</div>
		<div class="command-card not-prose">
			<div class="command-head">
				<span class="command-name"><span class="slash">/</span>{command.name}</span>
				<span class="text-surface-200 text-sm">{command.description}</span>
			</div>
			<ul class="command-options" id="command-options">
				<li class="sizer" aria-hidden="true">
					<span class="pill">{@render name(longest)}</span>
				</li>
				{#each required as o (o.name)}
					{@render row(o)}
				{/each}
				{#if showOptional}
					{#each optional as o, i (o.name)}
						<li
							in:unfold|global={{ delay: i * STAGGER }}
							out:unfold|global={{ delay: (optional.length - 1 - i) * STAGGER }}
						>
							{@render cells(o)}
						</li>
					{/each}
				{/if}
			</ul>
			{#if required.length && optional.length}
				<button
					type="button"
					class="toggle"
					aria-expanded={expanded}
					aria-controls="command-options"
					onclick={() => (expanded = !expanded)}
				>
					<ChevronDown size={16} aria-hidden="true" class="chevron" />
					{expanded ? 'Hide' : 'Show'} optional parameters
					{#if !expanded}<span class="count">{optional.length}</span>{/if}
				</button>
			{/if}
		</div>
		<div class="docs prose mt-5 max-w-none">
			<p>The rest of the page continues here, to see how the card sits between paragraphs.</p>
		</div>
	</div>
</div>

<style>
	.command-card {
		margin-top: 0.5rem;
		border: 1px solid var(--color-surface-700);
		border-radius: 0.5rem;
		background: color-mix(in oklab, var(--color-surface-950) 60%, transparent);
		overflow: hidden;
	}

	.command-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		padding: 0.6rem 0.9rem;
		background: linear-gradient(
			to right,
			color-mix(in oklab, var(--color-primary-500) 14%, var(--color-surface-900)),
			var(--color-surface-900) 70%
		);
		border-bottom: 1px solid var(--color-surface-700);
	}

	.command-name {
		font-family: var(--font-mono);
		font-size: 1.35rem;
		font-weight: 700;
		line-height: 1.2;
		color: var(--color-primary-300);
		text-shadow: 0 0 14px color-mix(in oklab, var(--blood) 45%, transparent);

		& .slash {
			color: var(--color-primary-500);
			margin-right: 0.05em;
		}
	}

	/* One grid for every row, so the name column is as wide as its longest name (within
	   reason) and the descriptions line up */
	.command-options {
		display: grid;
		grid-template-columns: minmax(0, max-content) 1fr;
		column-gap: 0.75rem;

		& li {
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: baseline;
			padding: 0.4rem 0.75rem;
			border-bottom: 1px solid var(--color-surface-800);
			&:last-child {
				border-bottom: none;
			}
		}
	}

	/* Holds the longest name's width in the name column, unseen */
	.command-options li.sizer {
		height: 0;
		padding-block: 0;
		border: none;
		overflow: hidden;
		visibility: hidden;
	}

	.toggle {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		width: 100%;
		padding: 0.45rem 0.75rem;
		border-top: 1px solid var(--color-surface-700);
		background: color-mix(in oklab, var(--color-surface-900) 70%, transparent);
		color: var(--color-surface-200);
		font-size: 0.9rem;
		text-align: left;
		transition:
			color 150ms,
			background-color 150ms;

		&:hover {
			color: var(--color-surface-50);
			background: var(--color-surface-900);
		}
		&:focus-visible {
			outline: 2px solid var(--color-primary-500);
			outline-offset: -2px;
		}
		& :global(.chevron) {
			transition: rotate 200ms;
		}
		&[aria-expanded='true'] :global(.chevron) {
			rotate: 180deg;
		}
		& .count {
			padding: 0 0.4rem;
			border-radius: 999px;
			font-size: 0.75rem;
			line-height: 1.4;
			background: color-mix(in oklab, var(--color-surface-400) 22%, transparent);
			color: var(--color-surface-100);
		}
	}

	.pill {
		justify-self: start;
		max-width: 11rem;
		padding: 0.05rem 0.4rem;
		border-radius: 0.25rem;
		font-family: var(--font-mono);
		font-size: 0.85rem;
		line-height: 1.4;
		/* Ash for optional options */
		color: var(--color-surface-100);
		background: color-mix(in oklab, var(--color-surface-400) 22%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-surface-300) 45%, transparent);

		&[data-required] {
			color: var(--color-primary-100);
			background: color-mix(in oklab, var(--color-primary-500) 16%, transparent);
			box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-primary-500) 40%, transparent);
		}
	}

	.description {
		color: var(--color-surface-200);
		line-height: 1.4;
	}

	/* Phones: the name over its description */
	@media (max-width: 40rem) {
		.command-options {
			grid-template-columns: 1fr;
			& li {
				row-gap: 0.15rem;
			}
		}
		.pill {
			max-width: none;
		}
	}
</style>
