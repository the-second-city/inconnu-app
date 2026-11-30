import { expect, test } from 'vitest';

import type { RunnableCommand } from '#lib/docs/commands.ts';
import type { DocsPage } from '#lib/types.ts';
import { docsHref, pageCommands, renderPage, type LinkedPage } from './render';

// The pages a rendered page can link to, keyed by source file
const PAGES = new Map<string, LinkedPage>([
	['README.md', { path: '', title: 'Inconnu' }],
	['guides/quickstart/README.md', { path: 'guides/quickstart', title: 'Quickstart' }],
	[
		'guides/quickstart/specialties.md',
		{ path: 'guides/quickstart/specialties', title: 'Specialties' }
	],
	['command-reference/rolls/README.md', { path: 'command-reference/rolls', title: 'Rolls' }],
	['command-reference/macros.md', { path: 'command-reference/macros', title: 'Macros' }]
]);

/** Render Markdown as if it were the page at `file`. */
const render = (markdown: string, file = 'guides/quickstart/specialties.md'): string => {
	const page: DocsPage = { path: '', file, title: 'Test', description: null, markdown };
	return renderPage(page, PAGES);
};

test.each([
	['', undefined, '/docs'],
	['guides/quickstart', undefined, '/docs/guides/quickstart'],
	['command-reference/macros', 'macro-create', '/docs/command-reference/macros#macro-create']
])('docsHref(%j, %j) is %j', (path: string, anchor: string | undefined, expected: string) => {
	expect(docsHref(path, anchor)).toBe(expected);
});

test('relative links to pages become docs routes', () => {
	const html = render(
		'See [macros](../../command-reference/macros.md) and [home](../../README.md).'
	);
	expect(html).toContain('href="/docs/command-reference/macros"');
	expect(html).toContain('href="/docs"');
});

test('links to a README go to its directory, keeping anchors', () => {
	const html = render('Try [/vr](../../command-reference/rolls/README.md#vr) now.');
	expect(html).toContain('href="/docs/command-reference/rolls#vr"');
});

test('links to unknown files are left alone', () => {
	expect(render('A [mystery](missing.md) link.')).toContain('href="missing.md"');
});

test('external links open in a new tab', () => {
	const html = render('Join [Discord](https://discord.gg/example).');
	expect(html).toContain('href="https://discord.gg/example"');
	expect(html).toContain('target="_blank"');
	expect(html).toContain('rel="noopener noreferrer"');
});

test('anchor-only links stay on the page', () => {
	const html = render('Jump to [setup](#server-setup).');
	expect(html).toContain('href="#server-setup"');
	expect(html).not.toContain('target=');
});

test('headings get GitHub-style anchors, numbering repeats', () => {
	const html = render(
		"## /macro create\n\n### You aren't able to upload images\n\n## Notes\n\n## Notes\n\n# 🥇 Specialties"
	);
	expect(html).toContain('<h2 id="macro-create">');
	expect(html).toContain('<h3 id="you-arent-able-to-upload-images">');
	expect(html).toContain('<h2 id="notes">');
	expect(html).toContain('<h2 id="notes-1">');
	expect(html).toContain('<h1 id="-specialties">');
});

test('code in a heading counts toward its anchor', () => {
	expect(render('### `experience_permissions`')).toContain('<h3 id="experience_permissions">');
});

test.each([
	['NOTE', 'Note', 'border-surface-400'],
	['TIP', 'Tip', 'border-success-500'],
	['IMPORTANT', 'Important', 'border-secondary-500'],
	['WARNING', 'Warning', 'border-warning-500'],
	['CAUTION', 'Caution', 'border-error-500']
])('[!%s] becomes a callout', (kind: string, label: string, border: string) => {
	const html = render(`> [!${kind}]\n> Some **bold** advice.`);
	expect(html).toContain('class="docs-alert');
	expect(html).toContain(border);
	expect(html).toContain(`role="note" aria-label="${label}"`);
	expect(html).toContain('<strong>bold</strong> advice.');
	expect(html).not.toContain('[!');
});

test('callouts keep code blocks and lists', () => {
	const html = render('> [!TIP]\n> Example:\n>\n> ```\n> /vr syntax:7 3 2\n> ```\n>\n> * One');
	expect(html).toContain('<pre><code>/vr syntax:7 3 2');
	expect(html).toContain('<li>One</li>');
});

test('ordinary and unknown blockquotes stay blockquotes', () => {
	expect(render('> Just a quote.')).toContain('<blockquote>');
	expect(render('> [!SHRUG]\n> Not a callout.')).toContain('<blockquote>');
});

test('an image alone in a paragraph becomes a figure with its title as the caption', () => {
	const html = render('![A roll](../../assets/roll.png "Example roll")');
	expect(html).toContain('<figure><img src="/docs/assets/roll.png" alt="A roll" loading="lazy">');
	expect(html).toContain('<figcaption>Example roll</figcaption>');
	expect(html).not.toContain('<p><figure>');
});

test('images in running text stay inline', () => {
	const html = render('Look: ![icon](../../assets/icon.png) here.');
	expect(html).toContain('<p>Look: <img src="/docs/assets/icon.png"');
	expect(html).not.toContain('<figure>');
});

test("a link alone in a paragraph becomes a card labeled with the page's title", () => {
	const html = render(
		'[`/vr`: the faster roll command](../../command-reference/rolls/README.md#vr)'
	);
	expect(html).toContain('href="/docs/command-reference/rolls#vr"');
	expect(html).toContain('not-prose');
	expect(html).toMatch(/<span class="[^"]*font-sans[^"]*">Rolls<\/span>/);
	expect(html).toContain('<code>/vr</code>: the faster roll command');
});

test("a link card isn't labeled when its text is the page's title", () => {
	const html = render('[Quickstart](../quickstart/README.md)');
	expect(html).toContain('not-prose');
	expect(html).not.toMatch(/font-sans/);
});

test('external links alone in a paragraph stay ordinary links', () => {
	const html = render('[Patreon](https://www.patreon.com/tiltowait)');
	expect(html).not.toContain('not-prose');
	expect(html).toContain('<p><a href="https://www.patreon.com/tiltowait"');
});

test('raw HTML is sanitized', () => {
	const html = render('Hi <script>alert(1)</script><img src="x.png" onerror="alert(1)">');
	expect(html).not.toContain('<script');
	expect(html).not.toContain('onerror');
});

test('details blocks survive sanitizing', () => {
	const html = render('<details>\n\n<summary>More</summary>\n\nHidden text\n\n</details>');
	expect(html).toContain('<details>');
	expect(html).toContain('<summary>More</summary>');
});

test('tables go in a panel that can scroll sideways', () => {
	const html = render('| Option | Notes |\n| --- | --- |\n| `name` | Short |');
	expect(html).toMatch(/<div class="docs-table"><table>[\s\S]*<\/table><\/div>/);
});

// The commands a page's command blocks can show, by full name
const COMMANDS = new Map<string, RunnableCommand>([
	[
		'character display',
		{
			name: 'character display',
			description: "Display a character's trackers.",
			options: [
				{
					name: 'player',
					description: "The character's owner <Storyteller only>",
					type: 6,
					required: false,
					choices: [],
					autocomplete: false,
					default: null
				}
			]
		}
	]
]);

/** Render Markdown with the test commands, as the page at `file`. */
const renderWithCommands = (markdown: string, file = 'command-reference/characters.md'): string =>
	renderPage({ path: '', file, title: 'Test', description: null, markdown }, PAGES, COMMANDS);

/** A `command` code block naming `name`. */
const block = (name: string): string => '```command\n' + name + '\n```';

test('a command block is the command card, rendered in place to hydrate', () => {
	const html = renderWithCommands(`${block('/character display')}\n\nShows a character.`);
	expect(html).toMatch(
		/^<div data-command="character display" data-anchor="character-display" data-level="2">/
	);
	expect(html).toContain("Display a character's trackers.");
	// The bot's text is escaped, though the card goes in after sanitizing
	expect(html).toContain('&lt;Storyteller only>');
	// Svelte's hydration markers survive
	expect(html).toContain('<!--[-->');
});

test("the card's name is a heading with the anchor its heading would have", () => {
	const html = renderWithCommands(`# Intro\n\n${block('/character display')}`);
	expect(html).toMatch(/<h2 id="character-display" class="command-name[^"]*">/);
	expect(html).not.toContain('<pre>');
});

test.each([
	['before any section', '', 2],
	['in an h1', '# Characters\n\n', 2],
	['in an h2', '## Basics\n\n', 3],
	['in an h3, after an h2', '## Basics\n\n### More\n\n', 4],
	['in an h6', '###### Deep\n\n', 6]
])('a card %s is a heading one level below it', (_, before, level) => {
	const html = renderWithCommands(`${before}${block('/character display')}`);
	expect(html).toMatch(new RegExp(`<h${level} id="character-display" class="command-name`));
});

test('cards in one section are siblings', () => {
	const html = renderWithCommands(
		`## Basics\n\n${block('/character display')}\n\n${block('/character display')}`
	);
	expect(html.match(/<h3 id="character-display(-1)?" class="command-name/g)).toHaveLength(2);
	// Each card's options list has its own id
	expect(html).toContain('id="command-options-character-display"');
	expect(html).toContain('id="command-options-character-display-1"');
});

test('a command block may leave out the slash', () => {
	expect(renderWithCommands(block('character display'))).toContain(
		'data-anchor="character-display"'
	);
});

test('anchors after a card count it, as GitHub would its heading', () => {
	const html = renderWithCommands(`${block('/character display')}\n\n## /character display`);
	expect(html).toContain('<h2 id="character-display-1">');
});

test.each([
	['no command', block('/character gone')],
	['another language', '```\n/character display\n```']
])('a code block naming %s stays code', (_, markdown) => {
	const html = renderWithCommands(markdown);
	expect(html).not.toContain('data-command');
	expect(html).toContain('<pre>');
});

test('a command heading stays a heading', () => {
	const html = renderWithCommands('## /character display');
	expect(html).toContain('<h2 id="character-display">');
	expect(html).not.toContain('data-command');
});

test("pageCommands lists the commands a page's cards show", () => {
	const html = renderWithCommands(`${block('/character display')}\n\nText`);
	expect(Object.keys(pageCommands(html, COMMANDS))).toEqual(['character display']);
});

test('an example block is drawn as pills', () => {
	const html = renderWithCommands('```example\n/character display player:@Nadea <b>\n```');
	expect(html).toContain('<div class="command-example not-prose">');
	expect(html).toContain('<span class="pill-name">player</span>');
	expect(html).toContain('data-copy="/character display player:@Nadea &lt;b&gt;"');
	expect(html).not.toContain('<pre>');
});

test('an example inside a tip is drawn too', () => {
	const html = renderWithCommands('> [!TIP]\n> Try:\n>\n> ```example\n> /character display\n> ```');
	expect(html).toMatch(/<div class="docs-alert[\s\S]*command-example/);
});

test("an example that doesn't read as a command stays code", () => {
	const html = renderWithCommands('```example\n/character gone player:x\n```');
	expect(html).toContain('<pre>');
	expect(html).not.toContain('command-example');
});

test('an example block of several lines is an example per line', () => {
	const html = renderWithCommands(
		'```example\n/character display player:a\n\n/character display player:b\n```'
	);
	expect(html.match(/class="command-example /g)).toHaveLength(2);
	expect(html).toContain('data-copy="/character display player:a"');
	expect(html).toContain('data-copy="/character display player:b"');
});

test("an example block with a line that isn't a command stays code", () => {
	const html = renderWithCommands('```example\n/character display\nthen this\n```');
	expect(html).toContain('<pre>');
	expect(html).not.toContain('command-example');
});

test.each([
	['an example', '<div data-example="3"></div>'],
	[
		'a command card',
		'<div data-command-card="character display" data-anchor="x" data-level="2"></div>'
	]
])("the docs' own HTML can't pass for %s's placeholder", (_, markdown) => {
	const html = renderWithCommands(`${markdown}\n\n\`\`\`example\n/character display\n\`\`\``);
	expect(html).toContain(markdown);
	expect(html.match(/command-example /g)).toHaveLength(1);
	expect(html).not.toContain('command-name');
});

test.each([
	['a command card', '<div data-command="character display"></div>', 'data-command'],
	['a copy button', '<button data-copy="/character display">Copy</button>', 'data-copy']
])("the docs' own HTML can't pass for %s in the browser", (_, markdown, attribute) => {
	const html = renderWithCommands(markdown);
	expect(html).not.toContain(attribute);
	expect(pageCommands(html, COMMANDS)).toEqual({});
});

test.each([
	['a callout', '> [!TIP]\n> #### Note\n>\n> Text.'],
	['a quote', '> #### Note']
])("a heading in %s doesn't start a section for the cards after it", (_, quote) => {
	const html = renderWithCommands(`## Basics\n\n${quote}\n\n${block('/character display')}`);
	expect(html).toMatch(/<h3 id="character-display" class="command-name/);
});
