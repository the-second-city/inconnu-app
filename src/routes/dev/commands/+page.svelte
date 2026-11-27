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
	<span class="mark" data-required={o.required || undefined} aria-hidden="true"></span>
	<span class="pill" data-required={o.required || undefined}
		>{@render name(o.name)}<span class="sr-only">{o.required ? ' (required)' : ' (optional)'}</span
		></span
	>
	<span class="description">{o.description}</span>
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
				<span class="command-description">{command.description}</span>
			</div>
			<div class="rule" aria-hidden="true"></div>
			<ul class="command-options" id="command-options">
				<li class="sizer" aria-hidden="true">
					<span class="pill">{@render name(longest)}</span>
				</li>
				{#each required as o (o.name)}
					<li>{@render cells(o)}</li>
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
					<span class="toggle-label">
						<ChevronDown size={14} aria-hidden="true" class="chevron" />
						{expanded ? 'Hide' : 'Show'} optional parameters
						{#if !expanded}<span class="count">{optional.length}</span>{/if}
					</span>
				</button>
			{/if}
		</div>
		<div class="docs prose mt-5 max-w-none">
			<p>The rest of the page continues here, to see how the card sits between paragraphs.</p>
		</div>
	</div>
</div>

<style>
	/* The double-hairline panel of the sheet's cards, with blood pooling behind the command */
	.command-card {
		--diamond: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Cpath d='M4 0 8 4 4 8 0 4z'/%3E%3C/svg%3E");
		position: relative;
		margin-top: 0.5rem;
		border: 1px solid color-mix(in oklab, var(--color-surface-400) 70%, transparent);
		border-radius: 0.375rem;
		background:
			radial-gradient(
				ellipse 60% 120% at 0% 0%,
				color-mix(in oklab, var(--blood) 30%, transparent),
				transparent 70%
			),
			linear-gradient(
				to bottom,
				color-mix(in oklab, var(--blood-dark) 14%, transparent),
				transparent 45%
			),
			color-mix(in oklab, var(--color-surface-950) 78%, transparent);
		box-shadow:
			inset 0 0 0 3px color-mix(in oklab, var(--color-surface-950) 60%, transparent),
			inset 0 0 0 4px color-mix(in oklab, var(--color-surface-500) 45%, transparent),
			inset 0 1px 24px oklch(0% 0 0 / 0.35),
			0 10px 30px -14px oklch(0% 0 0 / 0.9),
			0 0 40px -20px color-mix(in oklab, var(--blood) 60%, transparent);
		overflow: hidden;
	}

	.command-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.15rem 1rem;
		padding: 1rem 1.25rem 0.6rem;
	}

	/* Blood-gradient lettering, like the landing page's title */
	.command-name {
		font-family: var(--font-mono);
		font-size: 1.6rem;
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.01em;
		background: linear-gradient(
			to bottom,
			oklch(78% 0.13 22deg) 0%,
			var(--blood-bright) 60%,
			var(--blood) 100%
		);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 0 14px color-mix(in oklab, var(--blood) 55%, transparent));

		& .slash {
			margin-right: 0.08em;
			opacity: 0.7;
		}
	}

	.command-description {
		color: var(--color-surface-200);
		font-style: italic;
	}

	/* A hairline fading from a blood diamond at the left */
	.rule {
		--gem: 8px;
		height: var(--gem);
		margin: 0 1.25rem 0.25rem;
		background: linear-gradient(
			to right,
			var(--blood-bright) var(--gem),
			color-mix(in oklab, var(--blood-bright) 70%, transparent) var(--gem),
			transparent
		);
		mask:
			var(--diamond) left center / var(--gem) var(--gem) no-repeat,
			linear-gradient(black, black) center / 100% 1px no-repeat;
	}

	/* One grid for every row, so the name column is as wide as its longest name (within
	   reason) and the descriptions line up */
	.command-options {
		display: grid;
		grid-template-columns: auto minmax(0, max-content) 1fr;
		column-gap: 0.75rem;
		/* Inside the frame's inner hairline, so a hovered row's wash doesn't cover it */
		margin-inline: 5px;
		padding-bottom: 0.4rem;

		& li {
			position: relative;
			display: grid;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: baseline;
			padding: 0.45rem calc(1.25rem - 5px);
			transition: background-color 200ms;

			/* Hairlines between rows, fading at both ends */
			& + li:not(.sizer + li)::before {
				content: '';
				position: absolute;
				top: 0;
				inset-inline: calc(1.25rem - 5px);
				height: 1px;
				background: linear-gradient(
					to right,
					transparent,
					color-mix(in oklab, var(--color-surface-500) 45%, transparent) 20%,
					color-mix(in oklab, var(--color-surface-500) 45%, transparent) 80%,
					transparent
				);
			}

			/* A crimson wash from the left on hover */
			&:not(.sizer):hover {
				background: linear-gradient(
					to right,
					color-mix(in oklab, var(--blood) 16%, transparent),
					transparent 70%
				);
				& .mark[data-required] {
					filter: drop-shadow(0 0 6px var(--blood-bright));
				}
				& .mark:not([data-required]) {
					background: var(--color-surface-100);
				}
			}
		}
	}

	/* Holds the longest name's width in the name column, unseen */
	.command-options li.sizer {
		height: 0;
		padding-block: 0;
		overflow: hidden;
		visibility: hidden;
		& .pill {
			grid-column: 2;
		}
	}

	/* A blood bead for required options, a hollow bone diamond for optional ones */
	.mark {
		--size: 0.55rem;
		width: var(--size);
		height: var(--size);
		align-self: center;
		mask: var(--diamond) center / contain no-repeat;
		background: var(--color-surface-300);
		transition:
			filter 200ms,
			background-color 200ms;

		/* Hollow: the outline of the diamond */
		&:not([data-required]) {
			mask:
				var(--diamond) center / contain no-repeat exclude,
				var(--diamond) center / 45% 45% no-repeat;
			mask-composite: exclude;
		}

		&[data-required] {
			background: radial-gradient(
				circle at 35% 30%,
				oklch(80% 0.12 22deg),
				var(--blood-bright) 45%,
				var(--blood-dark)
			);
			filter: drop-shadow(0 0 3px color-mix(in oklab, var(--blood-bright) 70%, transparent));
		}
	}

	.pill {
		justify-self: start;
		max-width: 11rem;
		padding: 0.1rem 0.45rem;
		border-radius: 0.25rem;
		font-family: var(--font-mono);
		font-size: 0.85rem;
		line-height: 1.4;
		/* Ash for optional options */
		color: var(--color-surface-100);
		background: color-mix(in oklab, var(--color-surface-400) 18%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-surface-300) 40%, transparent);

		/* Blood for required ones, lit from above */
		&[data-required] {
			color: oklch(92% 0.04 22deg);
			background: linear-gradient(
				to bottom,
				color-mix(in oklab, var(--blood-bright) 45%, transparent),
				color-mix(in oklab, var(--blood-dark) 70%, transparent)
			);
			box-shadow:
				inset 0 1px 0 color-mix(in oklab, oklch(85% 0.1 22deg) 35%, transparent),
				inset 0 0 0 1px color-mix(in oklab, var(--blood-bright) 55%, transparent),
				0 0 10px -3px color-mix(in oklab, var(--blood) 80%, transparent);
		}
	}

	.description {
		color: var(--color-surface-200);
		line-height: 1.4;
	}

	/* An ornate divider: fading rules, diamond-tipped, around the label */
	.toggle {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 0.5rem 1.25rem 0.75rem;
		color: var(--color-surface-200);
		transition: color 200ms;

		&::before,
		&::after {
			--gem: 7px;
			content: '';
			flex: 1;
			height: var(--gem);
			background: linear-gradient(
				to var(--dir),
				transparent,
				color-mix(in oklab, var(--color-surface-400) 60%, transparent) calc(100% - var(--gem)),
				var(--color-surface-300) calc(100% - var(--gem))
			);
			mask:
				var(--diamond) var(--gem-x) center / var(--gem) var(--gem) no-repeat,
				linear-gradient(black, black) center / 100% 1px no-repeat;
			transition: background 200ms;
		}
		&::before {
			--dir: right;
			--gem-x: right;
		}
		&::after {
			--dir: left;
			--gem-x: left;
		}

		&:hover {
			color: var(--color-surface-50);
			&::before,
			&::after {
				background: linear-gradient(
					to var(--dir),
					transparent,
					color-mix(in oklab, var(--blood-bright) 70%, transparent) calc(100% - var(--gem)),
					var(--blood-bright) calc(100% - var(--gem))
				);
			}
		}
		&:focus-visible {
			outline: 2px solid var(--color-primary-500);
			outline-offset: -4px;
			border-radius: 0.375rem;
		}
		& :global(.chevron) {
			transition: rotate 250ms;
		}
		&[aria-expanded='true'] :global(.chevron) {
			rotate: 180deg;
		}
	}

	.toggle-label {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-family: var(--font-display);
		font-size: 0.75rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		white-space: nowrap;

		& .count {
			min-width: 1.3rem;
			padding: 0 0.35rem;
			border-radius: 999px;
			font-family: var(--font-body);
			font-size: 0.75rem;
			letter-spacing: 0;
			line-height: 1.5;
			text-align: center;
			background: color-mix(in oklab, var(--color-surface-400) 25%, transparent);
			color: var(--color-surface-50);
		}
	}

	/* Phones: the name over its description, beside the mark */
	@media (max-width: 40rem) {
		.command-head,
		.toggle {
			padding-inline: 1rem;
		}
		.rule {
			margin-inline: 1rem;
		}
		.command-options {
			grid-template-columns: auto 1fr;
			& li {
				row-gap: 0.15rem;
				padding-inline: calc(1rem - 5px);
			}
		}
		.mark {
			grid-row: 1;
		}
		.pill {
			grid-column: 2;
			max-width: none;
		}
		.description {
			grid-column: 2;
		}
	}
</style>
