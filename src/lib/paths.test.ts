import { expect, test, vi } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));

const { localPath } = await import('./paths');

test.each([
	['/characters', '/characters'],
	['/docs/macros?x=1#creating', '/docs/macros?x=1#creating'],
	['/', '/']
])('keeps a path on this site: %s', (url, path) => {
	expect(localPath(url)).toBe(path);
});

test.each([
	['nothing', null],
	['an empty string', ''],
	['another site', 'https://evil.example/'],
	['a protocol-relative URL', '//evil.example/'],
	['a backslash, read as a slash', '/\\evil.example/'],
	['a tab, which browsers strip', '/\t/evil.example'],
	['a newline, which browsers strip', '/\n/evil.example'],
	['dot segments, leaving //', '/..//evil.example'],
	['a dot segment, leaving //', '/.//evil.example'],
	['a dot segment after a path, leaving //', '/x/..//evil.example'],
	['encoded dot segments, leaving //', '/%2e%2e//evil.example'],
	['a relative path', 'characters'],
	['a script', 'javascript:alert(1)']
])('goes home for %s', (_, url) => {
	expect(localPath(url)).toBe('/');
});
