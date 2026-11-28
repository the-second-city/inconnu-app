import { expect, test } from 'vitest';

import type { RunnableCommand } from './commands';
import { exampleHtml, parseExample, valueParts } from './examples';

/** A test command taking the named text options. */
const command = (name: string, ...options: string[]): RunnableCommand => ({
	name,
	description: '',
	options: options.map((option) => ({
		name: option,
		description: '',
		type: 3,
		required: false,
		choices: [],
		autocomplete: false,
		default: null
	}))
});

const COMMANDS = new Map(
	[
		command('macro create', 'name', 'pool', 'comment'),
		command('macro', 'pool'),
		command('vm', 'syntax'),
		command('bookmarks')
	].map((c) => [c.name, c])
);

/** An example's options as `[name, value]` pairs. */
const args = (text: string): [string, string][] | undefined =>
	parseExample(text, COMMANDS)?.args.map((arg) => [arg.name, arg.value]);

test('parseExample reads the longest command name, then its options', () => {
	const example = parseExample('/macro create name:hunt pool:resolve+medicine', COMMANDS);
	expect(example?.command.name).toBe('macro create');
	expect(args('/macro create name:hunt pool:resolve+medicine')).toEqual([
		['name', 'hunt'],
		['pool', 'resolve+medicine']
	]);
});

test("a value runs to the next of the command's options, spaces and all", () => {
	expect(args('/macro create name:hunt comment:Nadea hunts  mortuaries pool:x')).toEqual([
		['name', 'hunt'],
		['comment', 'Nadea hunts mortuaries'],
		['pool', 'x']
	]);
	// Not an option of this command, so part of the value
	expect(args('/vm syntax:hunt hunger:4')).toEqual([['syntax', 'hunt hunger:4']]);
});

test('a command alone has no options', () => {
	expect(args('/bookmarks')).toEqual([]);
});

test.each([
	['no slash', 'macro create name:hunt'],
	['no such command', '/macro rename name:hunt'],
	['text before the first option', '/macro create hunt pool:x'],
	['options on a command without any', '/bookmarks newest'],
	['a second line', '/vm syntax:hunt\n/vm syntax:feed']
])("parseExample doesn't read a line with %s", (_, text) => {
	expect(parseExample(text, COMMANDS)).toBeNull();
});

test('valueParts finds required and optional placeholders', () => {
	expect(valueParts('<TRAIT>=<SPEC>, [SPEC2]')).toEqual([
		{ text: '<TRAIT>', placeholder: 'required' },
		{ text: '=', placeholder: null },
		{ text: '<SPEC>', placeholder: 'required' },
		{ text: ', ', placeholder: null },
		{ text: '[SPEC2]', placeholder: 'optional' }
	]);
});

test('exampleHtml draws a pill per option, escaped, and copies the line', () => {
	const example = parseExample('/macro create name:<NAME> comment:"a" & <b>', COMMANDS);
	if (!example) throw new Error("The example didn't parse");
	const html = exampleHtml(example);
	expect(html).toContain('<span class="pill-name">name</span>');
	expect(html).toContain('<span class="slot">NAME</span>');
	expect(html).toContain('&quot;a&quot; &amp; <span class="slot">b</span>');
	expect(html).toContain(
		'data-copy="/macro create name:&lt;NAME&gt; comment:&quot;a&quot; &amp; &lt;b&gt;"'
	);
});

test.each([['<5'], ['[draft'], ['a > b'], ['x]']])(
	'valueParts keeps %s, an unclosed bracket, as text',
	(value) => {
		expect(valueParts(value)).toEqual([{ text: value, placeholder: null }]);
	}
);

test('valueParts finds a placeholder beside an unclosed bracket', () => {
	expect(valueParts('<A>[b')).toEqual([
		{ text: '<A>', placeholder: 'required' },
		{ text: '[b', placeholder: null }
	]);
});
