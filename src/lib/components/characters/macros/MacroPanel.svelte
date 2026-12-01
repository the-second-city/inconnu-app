<script module lang="ts">
	/**
	 * What the panel shows: the macros, the form for a new one, the macros to edit (delete, or pick
	 * one to change), or the form for one of them.
	 */
	export type MacroPanelView = 'list' | 'add' | 'edit' | 'modify';

	/** Whether the panel's view is a macro's form, where the pool is picked from the sheet. */
	export const isFormView = (view: MacroPanelView): boolean => view === 'add' || view === 'modify';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { Ban, Loader2, Pencil, Plus, SaveCheck, X, Trash2, Zap } from '@lucide/svelte';

	import { FadeSwitch, prefersReducedMotion } from '#lib/state/fadeSwitch.svelte.ts';
	import { FloatingPanel } from '#lib/state/floatingPanel.svelte.ts';
	import { MacroDeletions } from '#lib/state/macroDeletions.svelte.ts';
	import { getPoolPicker } from '#lib/state/poolPicker.svelte.ts';
	import type { Character, Macro } from '#lib/types.ts';
	import BusySpinner from '#lib/components/ui/BusySpinner.svelte';
	import ScrollArea from '#lib/components/ui/ScrollArea.svelte';
	import ResizeHandles from '#lib/components/ui/ResizeHandles.svelte';
	import SheetHandle from '#lib/components/ui/SheetHandle.svelte';
	import MacroForm from './MacroForm.svelte';
	import MacroList from './MacroList.svelte';

	interface ComponentProps {
		character: Character;
		open: boolean;
		view?: MacroPanelView;
		// Shows the Add and Edit buttons, which call this with the view they open (so the page can
		// check first, then set `view`)
		onswitch?: (view: 'add' | 'edit') => void;
		// Brings the macros up to date after a save, which waits for it, so what's shown next (and
		// edited) isn't what was replaced
		refetch?: () => Promise<void>;
		// Whether editing has unsaved deletions or the new macro form has input, for the page to ask
		// before it closes the panel or leaves
		dirty?: boolean;
	}

	let {
		character,
		open = $bindable(),
		view = $bindable('list'),
		onswitch,
		refetch,
		dirty = $bindable(false)
	}: ComponentProps = $props();

	const macros = $derived(character.macros ?? []);

	// Editing's deletions: the macros marked (nothing's sent until Save), and those Save deleted,
	// hidden until a live update brings macros without them
	const deletions = new MacroDeletions();
	const submit = deletions.submit;
	$effect(() => {
		const current = macros;
		untrack(() => deletions.sync(current));
	});
	// The macros shown (editing shows the marked ones struck through, so each can be brought back),
	// and those still standing
	const shown = $derived(deletions.shown(macros));
	const remaining = $derived(deletions.standing(macros));
	const marked = $derived(deletions.marked.size);
	const hasChanges = $derived(view === 'edit' && marked > 0);
	// The macro being changed, in the modify view
	let target = $state<Macro | null>(null);
	const inForm = $derived(isFormView(view));
	// New each time a form is entered, so one that's still fading out isn't brought back as it was
	const formKey = $derived.by(() => (inForm ? { view, target } : null));
	let formDirty = $state(false); // The form has input (or changes)
	let formBusy = $state(false); // The form is saving
	// A save under way, the form's or the deletions', holds the panel as it is
	const busy = $derived(submit.busy || (inForm && formBusy));
	// The new macro form collapsed to a strip at the bottom, so the sheet is clear for picking traits
	let formCompact = $state(false);
	const wantsCompact = $derived(inForm && formCompact);
	// The layout shown, a beat behind: switching between the strip and the panel fades the one out,
	// switches while it's unseen, and fades the other in. The form inside stays mounted throughout
	// (it holds what's been entered), so they can't overlap. At once without motion, or while closed
	const layout = new FadeSwitch(false);
	$effect(() => {
		const wanted = wantsCompact;
		untrack(() => layout.set(wanted, !open || prefersReducedMotion()));
	});
	$effect(() => () => layout.cancel());
	const compact = $derived(layout.shown);
	// A new macro starts as the strip, since its pool is the main work (and the sheet should be clear
	// for it); Continue opens the name and details. An edited macro's form starts full. (Before the form
	// mounts, which focuses its name only if it's to stay full)
	$effect.pre(() => {
		const next = view;
		untrack(() => (formCompact = next === 'add'));
	});

	// Picking a trait from the sheet collapses the form, clearing the sheet for the rest (loading
	// an edited macro's pool doesn't count)
	const picker = getPoolPicker();
	$effect(() => {
		if (!picker) return;
		picker.locked = inForm && formBusy;
		return () => {
			picker.locked = false;
		};
	});
	let picked = 0;
	$effect(() => {
		const count = picker?.added ?? 0;
		untrack(() => {
			if (inForm && count > picked) formCompact = true;
			picked = count;
		});
	});
	// What leaving would lose: deletions not saved, or a macro not added or saved
	const unsaved = $derived(hasChanges || (inForm && formDirty));
	$effect(() => {
		dirty = unsaved;
	});

	/** Ask before discarding unsaved deletions or a new macro, as character edit mode does. True
	 * when there's nothing to lose, or the user agrees. */
	const confirmDiscard = (): boolean => !unsaved || confirm('Discard your unsaved changes?');

	/**
	 * Back out of a form (its Cancel, Escape), asking first if it has input: a new macro's to the
	 * list, an edited one's to editing.
	 */
	const cancelForm = () => {
		if (busy || !confirmDiscard()) return;
		leaveForm();
	};

	/** Leave a form, back where it came from. */
	const leaveForm = () => {
		formDirty = false;
		formBusy = false;
		view = view === 'modify' ? 'edit' : 'list';
	};

	/** Change a macro (its Edit button), asking first if deletions are marked, which it discards. */
	const modify = (macro: Macro) => {
		if (!confirmDiscard()) return;
		deletions.discard();
		target = macro;
		view = 'modify';
	};

	/** Start a macro's form over from the macro as it is now, as it changed elsewhere. */
	const reload = () => {
		const name = target?.name;
		target = macros.find((macro) => macro.name === name) ?? target;
	};

	/** Leave editing, restoring the macros marked for deletion. */
	const discardEdits = () => {
		deletions.discard();
		view = 'list';
	};

	/** Cancel editing (Cancel, Escape), asking first if anything's marked. */
	const cancelEditing = () => {
		if (busy || !confirmDiscard()) return;
		discardEdits();
	};

	/** Close the panel (its ✕), asking first if editing has unsaved deletions. */
	const close = () => {
		if (busy || !confirmDiscard()) return;
		open = false;
	};

	// On phones, the panel is a sheet from the bottom, resized by dragging its handle (SheetHandle).
	// Until it's dragged, it fits its content, up to 60%
	let panelHeight = $state(0); // As laid out, where a drag starts from
	let sheetHeight: number | null = $state(null); // In pixels, once dragged
	// On wider windows it hangs below the tab row, fitting its content, until it's dragged by its
	// header or resized from an edge: then it stays where it's put (double-clicking the header puts it
	// back)
	const floating = new FloatingPanel();
	const placed = $derived(compact ? null : floating.placement);
	/** Follow a press on the header, which drags the panel (wider windows only). */
	const pressHeader = (e: PointerEvent) => {
		if (panel && window.matchMedia?.('(min-width: 40rem)').matches) floating.press(e, panel);
	};
	let dragging = $state(false);
	/** Close from the handle (asking first, as the ✕ does), saying whether it closed. */
	const closeFromHandle = (): boolean => {
		close();
		return !open;
	};

	// Entering editing starts fresh
	$effect(() => {
		if (view !== 'edit') return;
		untrack(() => deletions.discard());
	});

	// Closing discards a macro in progress or unsaved deletions, so the panel reopens on the list
	$effect(() => {
		if (open) return;
		untrack(() => {
			// Whoever closed it has asked already (the ✕, Escape, or the sheet's handle)
			if (view === 'edit') discardEdits();
			formDirty = false;
			formBusy = false;
			view = 'list';
		});
	});

	/** Save the deletions (one at a time; see MacroDeletions), then back to the list. */
	const save = async () => {
		if (!hasChanges) return;
		if (await deletions.save(character._id, refetch)) view = 'list';
	};

	// Just viewing, a click (or tap) anywhere else closes the panel; editing and the forms stay open,
	// since the sheet is where their pools come from
	let panel: HTMLElement | undefined = $state();
	const handlePointer = (e: PointerEvent) => {
		if (!open || view !== 'list' || !panel) return;
		if (!panel.contains(e.target as Node)) open = false;
	};

	// Escape backs out of the form or editing, then closes the panel, unless something over it (a
	// popover or dialog) takes the key first
	const handleKey = (e: KeyboardEvent) => {
		if (!open || e.key !== 'Escape' || e.defaultPrevented) return;
		if (inForm) {
			cancelForm();
		} else if (view === 'edit') {
			cancelEditing();
		} else {
			open = false;
		}
	};

	// The panel's name, for screen readers, and its title, which editing shortens so the header's
	// buttons (Cancel, Delete N) fit on one line beside it. Editing a macro names it
	const names: Record<MacroPanelView, string> = $derived({
		list: 'Macros',
		add: 'New Macro',
		edit: 'Edit Macros',
		modify: target ? `Edit ${target.name}` : 'Edit Macro'
	});
	const titles: Record<MacroPanelView, string> = $derived({ ...names, edit: 'Edit' });

	// Switching views crossfades: the old and new share a grid cell while one fades out and the
	// other in, so neither waits for the other
	const crossfade = { duration: 200 };
	// The header's buttons, which change with the view, crossfade in place at its right
	const stacked = 'col-start-1 row-start-1 flex items-center gap-1';
</script>

<svelte:window
	bind:innerWidth={floating.windowWidth}
	bind:innerHeight={floating.windowHeight}
	onkeydown={handleKey}
	onpointerdown={handlePointer}
/>

<!--
@component
The macros in a floating panel, opened from a Macros button. It isn't modal: the sheet stays usable
beside it (it's where a new macro's pool will come from). With `onswitch`, Add switches it to the
new macro form, and Edit (with macros to edit) to editing: each macro gets Edit and Delete buttons,
and Cancel and Save replace Add and Edit. A macro's Edit opens its form, which returns to editing.
On phones it's a sheet at the bottom, where the floating buttons were (they make way while it's
open), resized by its handle; wider, at the window's right, below the tab row (and the
Macros button), until it's dragged by its header or resized from its edges.
-->
{#if compact}
	<!-- Room at the end of the page, so its last rows can scroll clear of the strip. Phones have the
	     page's own, for the floating buttons beside it -->
	<div class="hidden h-24 sm:block" aria-hidden="true"></div>
{/if}

{#if open}
	<div
		bind:this={panel}
		bind:offsetHeight={panelHeight}
		id="macro-panel"
		role="dialog"
		aria-modal="false"
		class={[
			'card popover-gothic fixed z-40 flex flex-col transition-[opacity,height] duration-150',
			(dragging || floating.dragging) && 'transition-none',
			// Its own layer while it moves, so the compositor moves it
			floating.shift && 'will-change-[translate]',
			// Resized as a sheet (phones only)
			!compact && sheetHeight !== null && 'max-sm:h-(--sheet-height) max-sm:max-h-[90dvh]',
			// Moved or resized (wider windows only). Moved, it keeps the limit it had where it hung
			// (so a long list doesn't grow to fill the room a move up made), within the window
			placed && 'sm:inset-auto! sm:left-(--float-left)! sm:w-(--float-width)!',
			// Held by its top edge, or (fitting its content, dropped low) its bottom edge, without the
			// margin the page's spacing adds, which would lift it
			placed &&
				(placed.bottom === null ? 'sm:top-(--float-top)!' : 'sm:bottom-(--float-bottom)! sm:mb-0!'),
			placed &&
				(placed.height === null
					? 'sm:max-h-[min(var(--float-max),calc(100vh-16.5rem))]!'
					: 'sm:h-(--float-height)! sm:max-h-(--float-max)!'),
			layout.fading && 'opacity-0',
			compact && 'pool-strip',
			compact
				? // A strip along the bottom: the window's width on phones (the floating buttons make
					// way while the panel's open)
					'inset-x-4 bottom-4 sm:right-auto sm:bottom-6 sm:left-1/2 sm:w-[36rem] sm:-translate-x-1/2'
				: 'inset-x-4 bottom-4 max-h-[60vh] sm:inset-x-auto sm:top-60 sm:right-6 sm:bottom-auto sm:max-h-[calc(100vh-16.5rem)] sm:w-96'
		]}
		aria-labelledby={compact ? undefined : 'macro-panel-title'}
		aria-label={compact ? names[view] : undefined}
		style:--sheet-height={sheetHeight === null ? undefined : `${sheetHeight}px`}
		style:translate={!compact && floating.shift
			? `${floating.shift.x}px ${floating.shift.y}px`
			: undefined}
		style:--float-top={placed && `${placed.top}px`}
		style:--float-bottom={placed?.bottom != null ? `${placed.bottom}px` : undefined}
		style:--float-left={placed && `${placed.left}px`}
		style:--float-width={placed && `${placed.width}px`}
		style:--float-height={placed?.height != null ? `${placed.height}px` : undefined}
		style:--float-max={placed && `${floating.maxHeight}px`}
		transition:fly={{ x: 24, duration: 200 }}
	>
		{#if !compact}
			<!-- On phones: drag to resize the panel, or below a fifth to close it -->
			<SheetHandle
				label="Macros panel height"
				bind:height={sheetHeight}
				bind:dragging
				current={panelHeight}
				onclose={closeFromHandle}
			/>
			<!-- On wider windows: its edges and corners resize it -->
			<ResizeHandles {floating} {panel} label="Resize the macros panel" />
		{/if}
		<!-- On wider windows, dragging it moves the panel (a finger too: it doesn't pan the page);
		     double-clicking puts it back. (A pointer's convenience: it has nothing to focus, and the
		     keyboard resizes it from its corner) -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<header
			class={[
				'border-surface-500 flex items-center gap-2 border-b px-4 py-3 sm:cursor-move sm:touch-none',
				floating.dragging && 'select-none'
			]}
			hidden={compact}
			onpointerdown={pressHeader}
			ondblclick={(e) => {
				if (!(e.target as Element).closest('button')) floating.reset();
			}}
		>
			<Zap size={18} class="text-primary-400 shrink-0" />
			<h2
				id="macro-panel-title"
				class="font-display grid min-w-0 text-sm tracking-[0.04em] uppercase"
			>
				<span class="sr-only">{names[view]}</span>
				{#key view}
					<span
						class="col-start-1 row-start-1 truncate"
						aria-hidden="true"
						transition:fade={crossfade}>{titles[view]}</span
					>
				{/key}
			</h2>
			<div class="ml-auto grid justify-items-end">
				{#if onswitch && view === 'list'}
					<div class={stacked} transition:fade={crossfade}>
						{#if macros.length > 0}
							<button
								type="button"
								class="btn btn-sm btn-gothic btn-gothic-bone"
								onclick={() => onswitch('edit')}
								aria-label="Edit macros"
							>
								<Pencil size={14} />
								<span>Edit</span>
							</button>
						{/if}
						<button
							type="button"
							class="btn btn-sm btn-gothic btn-gothic-bone"
							onclick={() => onswitch('add')}
							aria-label="Add macro"
						>
							<Plus size={16} />
							<span>Add</span>
						</button>
					</div>
				{:else if view === 'edit'}
					<div class={stacked} transition:fade={crossfade}>
						<button
							type="button"
							class="btn btn-sm btn-gothic btn-gothic-ash"
							onclick={cancelEditing}
							disabled={submit.busy}
						>
							<Ban size={14} />
							<span>Cancel</span>
						</button>
						<button
							type="button"
							class="btn btn-sm btn-gothic btn-gothic-blood"
							onclick={save}
							disabled={submit.busy || !hasChanges}
							aria-busy={submit.busy}
						>
							{#if submit.busy}
								<Loader2 size={14} class="animate-spin" />
							{:else if marked > 0}
								<Trash2 size={14} />
							{:else}
								<SaveCheck size={14} />
							{/if}
							<!-- Saving only deletes, so it says how many -->
							<span>{marked > 0 ? `Delete ${marked}` : 'Save'}</span>
						</button>
					</div>
				{/if}
			</div>
			<button
				type="button"
				class="hover:preset-tonal-surface rounded-full p-1 opacity-70 hover:opacity-100"
				onclick={close}
				disabled={busy}
				aria-label="Close macros"
				title="Close (Esc)"
			>
				<X size={16} />
			</button>
		</header>
		<!-- In the strip, a list still fading out (picking straight after Add) stays out of it -->
		<ScrollArea
			class={['grid content-start px-4', compact ? 'py-2 [&>[data-list]]:hidden' : 'py-3']}
		>
			{#if inForm}
				{#key formKey}
					<!-- Global, as it's the view that changes, outside the key -->
					<div class="col-start-1 row-start-1" transition:fade|global={crossfade}>
						<MacroForm
							{character}
							macro={view === 'modify' ? (target ?? undefined) : undefined}
							bind:dirty={formDirty}
							bind:busy={formBusy}
							focusName={!wantsCompact}
							bind:compact={() => compact, (value) => (formCompact = value)}
							oncancel={cancelForm}
							{refetch}
							onreload={reload}
							onsaved={leaveForm}
						/>
					</div>
				{/key}
			{:else}
				<!-- The list and editing share this: editing adds the Edit and Delete buttons -->
				<div
					class="col-start-1 row-start-1 flex flex-col gap-3"
					data-list
					transition:fade={crossfade}
				>
					{#if submit.busy}
						<BusySpinner label="Saving the macros…" />
					{:else}
						{#if shown.length > 0}
							<MacroList
								{character}
								macros={view === 'edit' ? shown : remaining}
								ondelete={view === 'edit' ? (macro) => deletions.marked.add(macro.name) : undefined}
								onedit={view === 'edit' ? modify : undefined}
								marked={view === 'edit' ? deletions.marked : undefined}
								onrestore={(macro) => deletions.marked.delete(macro.name)}
							/>
							{#if view === 'edit' && remaining.length === 0}
								<p class="text-surface-300 italic">Saving will delete all of the macros.</p>
							{/if}
						{:else}
							<p class="text-surface-300 italic">No macros yet.</p>
						{/if}
						{#if submit.error}
							<p class="card preset-tonal-error p-3 text-sm" role="alert">{submit.error}</p>
						{/if}
					{/if}
				</div>
			{/if}
		</ScrollArea>
	</div>
{/if}

<style>
	/* The strip stands out from the sheet it floats over: a blood-tinted panel with a crimson edge
	   and a faint glow (popover-gothic's fill and border are variables) */
	.pool-strip {
		--popover-bg: color-mix(in oklab, var(--blood-dark) 45%, var(--color-surface-900));
		--popover-border: color-mix(in oklab, var(--blood-bright) 60%, var(--color-surface-400));
		box-shadow:
			inset 0 0 0 3px var(--popover-bg),
			inset 0 0 0 4px color-mix(in oklab, var(--blood-bright) 30%, transparent),
			0 0 0 1px oklch(0% 0 0 / 0.6),
			0 0 24px color-mix(in oklab, var(--blood-bright) 25%, transparent),
			0 20px 40px -12px oklch(0% 0 0 / 0.9);
	}
</style>
