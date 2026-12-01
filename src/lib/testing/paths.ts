/**
 * A stand-in for `$app/paths`, whose `resolve()` needs SvelteKit's runtime. Use it with
 * `vi.mock('$app/paths', () => import('#lib/testing/paths.ts'))`.
 */

/**
 * `resolve()` as SvelteKit's, without a base path: a path (`characters`) gets its leading `/`; a
 * route ID (`/(authed)/characters/guild/[guild=snowflake]`) drops its groups and takes its params,
 * an empty rest param dropping its segment (`/docs/[...path]` with `path: ''` is `/docs`). A
 * missing param throws, as SvelteKit's does.
 */
export const resolve = (id: string, params: Record<string, string> = {}): string => {
	if (!id.startsWith('/')) return `/${id}`;

	const segments = id
		.split('/')
		.filter((segment) => segment && !/^\(.+\)$/.test(segment))
		.map((segment) =>
			segment.replace(
				/\[(\.\.\.)?(\w+)(?:=\w+)?\]/g,
				(_, rest: string | undefined, name: string) => {
					const value = params[name];
					if (value === undefined || (value === '' && !rest)) {
						throw new Error(`Missing param "${name}" for ${id}`);
					}
					return value;
				}
			)
		);

	return '/' + segments.filter(Boolean).join('/');
};
