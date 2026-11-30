import { API_KEY, INCONNU_API_URL } from '$app/env/private';
import { getErrorDetail } from '#lib';
import { fetchApi } from '#lib/server/api.ts';
import type { DocsBundle, DocsNavItem, DocsNavSection } from '#lib/types.ts';
import { runnableCommands, type RunnableCommand } from '#lib/docs/commands.ts';
import { pageCommands, renderPage } from './render';

export { docsHref } from './render';

export interface RenderedDocsPage {
	path: string;
	title: string;
	description: string | null;
	html: string;
	commands: Record<string, RunnableCommand>; // Those its command cards show, by name
}

export interface Docs {
	version: string;
	nav: DocsNavSection[];
	pages: Map<string, RenderedDocsPage>;
	redirects: Record<string, string>;
}

// The bot serves the docs from memory, so a quick ETag check is cheap. We still
// check at most this often, and keep serving the last good copy if it's down.
const RECHECK_MS = 60_000;

let cached: Docs | null = null;
let checkedAt = 0;
let pending: Promise<Docs> | null = null;

/** Render every page in the bundle. */
const build = (bundle: DocsBundle): Docs => {
	const pagesByFile = new Map(
		bundle.pages.map((page) => [page.file, { path: page.path, title: page.title }])
	);
	// A bot older than the command cards sends none, and its pages' command blocks stay code
	const commands = new Map(runnableCommands(bundle.commands ?? []).map((c) => [c.name, c]));
	const pages = new Map(
		bundle.pages.map((page) => {
			const html = renderPage(page, pagesByFile, commands);
			return [
				page.path,
				{
					path: page.path,
					title: page.title,
					description: page.description,
					html,
					commands: pageCommands(html, commands)
				}
			];
		})
	);
	return { version: bundle.version, nav: bundle.nav, pages, redirects: bundle.redirects };
};

/** Fetch the docs if they've changed since we last rendered them. */
const refresh = async (): Promise<Docs> => {
	const headers: Record<string, string> = { Authorization: `Bearer ${API_KEY}` };
	if (cached) {
		headers['If-None-Match'] = `"${cached.version}"`;
	}

	try {
		// Timed, so a hung API serves the last good copy instead of holding every docs page
		const response = await fetchApi(`${INCONNU_API_URL}/docs`, { headers });
		if (response.status === 304 && cached) {
			return cached;
		}
		if (!response.ok) {
			throw new Error(await getErrorDetail(response, 'Failed to load the docs'));
		}
		cached = build(await response.json());
		return cached;
	} catch (err) {
		if (cached) {
			console.error('Docs: serving the last good copy;', err);
			return cached;
		}
		throw err;
	} finally {
		checkedAt = Date.now();
	}
};

export interface DocsLink {
	path: string;
	title: string;
}

/** Every docs page in sidebar order, for previous/next links. */
export const readingOrder = (nav: DocsNavSection[]): DocsLink[] => {
	const links: DocsLink[] = [];
	const walk = (items: DocsNavItem[]) => {
		for (const item of items) {
			if (item.path !== null) {
				links.push({ path: item.path, title: item.title });
			}
			walk(item.children);
		}
	};
	nav.forEach((section) => walk(section.items));
	return links;
};

/** The rendered docs. */
export const getDocs = async (): Promise<Docs> => {
	if (cached && Date.now() - checkedAt < RECHECK_MS) {
		return cached;
	}
	// Concurrent requests share one fetch
	pending ??= refresh().finally(() => (pending = null));
	return pending;
};
