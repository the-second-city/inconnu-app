<script lang="ts">
	import { hydrate, unmount, untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	import { DOCS_CARD_CLASSES } from '#lib/constants/docsStyles.ts';
	import Meta from '#lib/components/layout/Meta.svelte';
	import DocsNav from '#lib/components/docs/DocsNav.svelte';
	import CommandCard from '#lib/components/docs/CommandCard.svelte';
	import type { RunnableCommand } from '#lib/docs/commands.ts';
	import { copyExamples } from '#lib/docs/examples.ts';

	let { data }: { data: PageData } = $props();

	const title = $derived(
		data.page.path === '' ? 'Docs | Inconnu' : `${data.page.title} — Docs | Inconnu`
	);

	/**
	 * Brings the page's command cards to life: the server rendered them into its HTML, and
	 * each hydrates in place, so nothing moves as they do.
	 */
	const commandCards =
		(commands: Record<string, RunnableCommand>): Attachment<HTMLElement> =>
		(article) => {
			const cards = [...article.querySelectorAll<HTMLElement>('[data-command]')].flatMap(
				(target) => {
					const command = commands[target.dataset.command ?? ''];
					const anchor = target.dataset.anchor ?? '';
					const level = Number(target.dataset.level);
					return command
						? [hydrate(CommandCard, { target, props: { command, anchor, level } })]
						: [];
				}
			);
			return () => cards.forEach((card) => unmount(card));
		};

	let contentsOpen = $state(false);
	afterNavigate(() => {
		contentsOpen = false;
	});
</script>

<Meta {title} description={data.page.description ?? undefined} />

{#snippet pageLink(link: { path: string; title: string }, label: string, align: string)}
	<a
		href={resolve('/docs/[...path]', { path: link.path })}
		class="{DOCS_CARD_CLASSES.card} {align}"
	>
		<span class={DOCS_CARD_CLASSES.label}>{label}</span>
		<span class={DOCS_CARD_CLASSES.title}>{link.title}</span>
	</a>
{/snippet}

<div class="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
	<aside class="border-surface-500 hidden border-r pr-6 lg:block">
		<DocsNav nav={data.nav} current={data.page.path} storageKey="docs-nav-sidebar" />
	</aside>

	<div class="space-y-4">
		<details bind:open={contentsOpen} class="card preset-outlined-surface-500 p-3 lg:hidden">
			<summary class="cursor-pointer font-semibold">Contents</summary>
			<div class="mt-3">
				<DocsNav nav={data.nav} current={data.page.path} storageKey="docs-nav-contents" />
			</div>
		</details>
		<!-- Keyed, so a new page's cards hydrate in a new article, after its HTML is in. The
		     cards' commands are untracked: a load that brings the same HTML brings a new but
		     equal object, and rehydrating would unmount the cards, then find nothing to hydrate -->
		{#key data.page.html}
			<article
				class="docs prose max-w-none"
				{@attach commandCards(untrack(() => data.page.commands))}
				{@attach copyExamples}
			>
				<!-- Safe: rendered from the bot's docs and sanitized by DOMPurify on the server; the
				     command cards and examples go in after, as the app's own markup with the text escaped -->
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html data.page.html}
			</article>
		{/key}

		{#if data.previous || data.next}
			<nav aria-label="Previous and next pages" class="grid gap-4 pt-4 sm:grid-cols-2">
				{#if data.previous}
					{@render pageLink(data.previous, 'Previous', 'text-left')}
				{:else}
					<span class="hidden sm:block"></span>
				{/if}
				{#if data.next}
					{@render pageLink(data.next, 'Next', 'text-right')}
				{/if}
			</nav>
		{/if}
	</div>
</div>
