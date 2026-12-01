<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { slide, type TransitionConfig } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { CommandOption } from '#lib/types.ts';
	import { takes, type RunnableCommand } from '#lib/docs/commands.ts';

	// A command card for the docs: a Discord command's options, required ones first, with the
	// optional ones folded away until asked for

	interface CommandCardProps {
		command: RunnableCommand;
		// The card's id in the page: its name becomes a heading with it, so links and the
		// page's outline find it
		anchor: string;
		// That heading's level, one below the section it's in
		level: number;
	}
	let { command, anchor, level }: CommandCardProps = $props();

	const required = $derived(command.options.filter((o) => o.required));
	const optional = $derived(command.options.filter((o) => !o.required));
	// The longest name, which an unseen row holds, so the name column doesn't change width as
	// the optional options unfold
	const longest = $derived(
		command.options.reduce((a, b) => (b.name.length > a.name.length ? b : a), { name: '' }).name
	);

	/** False, and false again whenever the command changes. */
	const reset = (): boolean => {
		void command;
		return false;
	};

	// The optional options show when asked for, or always for a command with nothing required.
	// A new command starts collapsed
	let expanded = $derived.by(reset);
	const showOptional = $derived(expanded || required.length === 0);
	const duration = $derived(prefersReducedMotion.current ? 0 : 260);
	// Each row starts a beat after the one before it (the last first, on closing)
	const STAGGER = 35;

	// Rows animate only when the toggle opens or closes them. A new command swaps the whole
	// list at once, since rows animating out alongside the next command's rows coming in
	// jumped around (and in WebKit, left a row behind)
	let toggling = $derived.by(reset);

	/** A row unfolding: its height opens as it fades in and drops into place. */
	const unfold = (node: Element, { delay }: { delay: number }): TransitionConfig => {
		const time = toggling ? duration : 0;
		const open = slide(node, { duration: time, easing: cubicOut });
		return {
			delay: time ? delay : 0,
			duration: time,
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

	// From the anchor (unique in the page, as two cards of one command get -1), not
	// $props.id(): docs pages render each card on its own and hydrate it later, which a page's
	// running count of IDs wouldn't survive
	const listId = $derived(`command-options-${anchor}`);
</script>

{#snippet name(text: string)}{#each nameParts(text) as part, i (i)}{#if i}<wbr
			/>{/if}{part}{/each}{/snippet}

{#snippet cells(o: CommandOption)}
	{@const t = takes(o)}
	<span class="name-cell">
		<span class="mark" data-required={o.required || undefined} aria-hidden="true"></span>
		<span class="pill" data-required={o.required || undefined}
			>{@render name(o.name)}<span class="sr-only"
				>{o.required ? ' (required)' : ' (optional)'}</span
			></span
		>
	</span>
	<span class="details">
		<span class="description">{o.description}</span>
		<span class="takes">
			<span class="kind">{t.label}</span>
			{#each t.chips as c (c.label)}<span class="choice" data-default={c.default || undefined}
					>{c.label}</span
				>{/each}
			{#if t.default !== null}
				<span class="default">default {t.default}</span>
			{/if}
		</span>
	</span>
{/snippet}

<div class="command-card not-prose">
	<div class="command-head">
		<svelte:element this={`h${level}`} id={anchor} class="command-name"
			><span class="slash">/</span><span class="word">{command.name}</span></svelte:element
		>
		<span class="command-description">{command.description}</span>
	</div>
	{#if command.options.length}
		<div class="rule" aria-hidden="true"></div>
		<ul class="command-options" id={listId}>
			<li class="sizer" aria-hidden="true">
				<span class="name-cell"
					><span class="mark"></span><span class="pill">{@render name(longest)}</span></span
				>
			</li>
			<!-- A new command's rows are new rows, not the last command's reused -->
			{#key command}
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
			{/key}
		</ul>
	{/if}
	{#if required.length && optional.length}
		<button
			type="button"
			class="toggle"
			aria-expanded={expanded}
			aria-controls={listId}
			onclick={() => {
				toggling = true;
				expanded = !expanded;
			}}
		>
			<span class="toggle-label">
				<ChevronDown size={14} aria-hidden="true" class="chevron" />
				{expanded ? 'Hide' : 'Show'} optional parameters
				{#if !expanded}<span class="count">{optional.length}</span>{/if}
			</span>
		</button>
	{/if}
</div>

<style>
	/* The double-hairline panel of the sheet's cards */
	.command-card {
		--diamond: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Cpath d='M4 0 8 4 4 8 0 4z'/%3E%3C/svg%3E");
		position: relative;
		/* It opens a section, in its heading's place */
		margin-block: 2rem 1.25rem;
		border: 1px solid color-mix(in oklab, var(--color-surface-400) 70%, transparent);
		border-radius: 0.375rem;
		/* Blood across the top, behind the heading, fading out just below it */
		background:
			linear-gradient(
				to bottom,
				color-mix(in oklab, var(--blood) 42%, transparent) 0,
				color-mix(in oklab, var(--blood) 22%, transparent) 3.5rem,
				transparent 6.5rem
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
		margin: 0;
		/* A link to the heading shows the whole card, not just its name */
		scroll-margin-top: 2.25rem;
		font-family: var(--font-mono);
		font-size: 1.6rem;
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.01em;
		filter: drop-shadow(0 0 14px color-mix(in oklab, var(--blood) 55%, transparent));

		/* Each part clips its own gradient: WebKit doesn't paint a parent's clipped
		   background into a child's text */
		& > span {
			-webkit-background-clip: text;
			background-clip: text;
			color: transparent;
		}
		& .word {
			background-image: linear-gradient(
				to bottom,
				oklch(93% 0.05 22deg) 0%,
				oklch(80% 0.13 22deg) 50%,
				oklch(68% 0.19 24deg) 100%
			);
		}
		/* Dimmer, without opacity, which WebKit would also lose */
		& .slash {
			margin-right: 0.08em;
			background-image: linear-gradient(
				to bottom,
				oklch(72% 0.16 22deg) 0%,
				oklch(62% 0.2 24deg) 100%
			);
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
		grid-template-columns: minmax(0, max-content) 1fr;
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
	}

	/* The mark beside the pill, centered on its first line; the cell's baseline is the pill's */
	.name-cell {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}

	/* A blood bead for required options, a hollow bone diamond for optional ones */
	.mark {
		--size: 0.55rem;
		width: var(--size);
		height: var(--size);
		flex-shrink: 0;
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

	.details {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	/* What the option takes: a small line under the description */
	.takes {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.35rem;
		font-size: 0.8rem;
		line-height: 1.3;
		color: var(--color-surface-200);
	}
	.kind {
		font-style: italic;
	}
	.choice {
		padding: 0 0.35rem;
		border-radius: 0.2rem;
		color: var(--color-surface-100);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-surface-400) 45%, transparent);

		&[data-default]::after {
			content: ' · default';
			color: var(--color-surface-300);
			font-style: italic;
		}
	}
	.default {
		font-style: italic;
		&::before {
			content: '· ';
		}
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
			grid-template-columns: 1fr;
			& li {
				row-gap: 0.15rem;
				padding-inline: calc(1rem - 5px);
			}
		}
		.pill {
			max-width: none;
		}
		/* Under the pill, past the mark */
		.details {
			padding-left: calc(0.55rem + 0.75rem);
		}
	}
</style>
