import { resolve } from '$app/paths';
import type { Pathname, RouteId } from '$app/types';

/**
 * `resolve()` for a path held in a variable typed as any of the app's paths (say, a link's
 * `href` prop). `resolve()`'s arguments are typed as one tuple per route, and once the app has
 * more than about 25 routes, TypeScript can't match an argument of the whole union against them.
 * This checks the argument as a `Pathname` (or route ID) instead, then calls `resolve()`.
 */
export const resolvePathname = (path: Pathname | RouteId): string =>
	(resolve as (path: string) => string)(path);

/** A stand-in origin for reading a relative URL; never a real site. */
const LOCAL_ORIGIN = 'http://local.invalid';

/**
 * Where a return URL (a sign-in's `callbackUrl`) leads, if it's a path on this site, as the
 * browser will read it (path, query, and hash), else home. It's parsed, not just checked for
 * a leading `/`, since browsers strip tabs and newlines from URLs and read `\` as `/`: a prefix
 * check would let `/<tab>/evil.example` through as `//evil.example`, another site. Its path
 * mustn't start with `//` either, which dot segments can make (`/..//evil.example`).
 */
export const localPath = (url: string | null | undefined): string => {
	if (!url?.startsWith('/')) return '/';
	try {
		const parsed = new URL(url, LOCAL_ORIGIN);
		// Parsing resolves dot segments, so `/..//evil.example` stays here but comes out as the
		// path `//evil.example`, which alone reads as another site
		if (parsed.origin !== LOCAL_ORIGIN || parsed.pathname.startsWith('//')) return '/';
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return '/';
	}
};
