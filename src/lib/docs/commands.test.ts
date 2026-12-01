import { expect, test } from 'vitest';
import type { CommandChoice, CommandOption, SlashCommand } from '#lib/types.ts';
import { runnableCommands, takes } from '#lib/docs/commands.ts';

/** An optional option, with whatever the test sets. */
const option = (fields: Partial<CommandOption>): CommandOption => ({
	name: 'opt',
	description: 'An option',
	type: 3,
	required: false,
	choices: [],
	autocomplete: false,
	default: null,
	...fields
});

/** Choices named as their values, as the bot's number choices are. */
const numbers = (from: number, to: number): CommandChoice[] =>
	Array.from({ length: to - from + 1 }, (_, i) => ({ name: String(from + i), value: from + i }));

test('runnableCommands flattens subcommands and groups into full names', () => {
	const commands: SlashCommand[] = [
		{ name: 'roll', description: 'Roll', options: [option({ name: 'pool' })] },
		{
			name: 'character',
			description: 'Characters',
			options: [{ name: 'display', description: 'Display', type: 1, options: [] }]
		},
		{
			name: 'experience',
			description: 'XP',
			options: [
				{
					name: 'remove',
					description: 'Remove',
					type: 2,
					options: [{ name: 'entry', description: 'Entry', type: 1, options: [] }]
				}
			]
		}
	];
	expect(runnableCommands(commands).map((c) => c.name)).toEqual([
		'roll',
		'character display',
		'experience remove entry'
	]);
});

test.each([
	['text', option({}), 'Text'],
	['limited text', option({ max_length: 300 }), 'Text, up to 300 characters'],
	['a character', option({ name: 'character', autocomplete: true }), 'Character name'],
	['other autocompleted text', option({ name: 'spc', autocomplete: true }), 'Text'],
	['a ranged number', option({ type: 4, min_value: 0, max_value: 5 }), 'Number, 0–5'],
	['a negative range', option({ type: 4, min_value: -10, max_value: 10 }), 'Number, −10 to 10'],
	['a number at least', option({ type: 4, min_value: 1 }), 'Number, 1 or more'],
	['true/false', option({ type: 5 }), 'True/false'],
	['a member', option({ type: 6 }), 'Server member'],
	['a file', option({ type: 11 }), 'File']
])('takes labels %s', (_, given, label) => {
	expect(takes(given).label).toBe(label);
});

test('takes reads choices that are one run of numbers as a number', () => {
	const result = takes(option({ type: 4, choices: numbers(0, 10), default: 1 }));
	expect(result).toEqual({ label: 'Number, 0–10', chips: [], default: '1' });
});

test("takes folds a run of numbers among other choices into one chip, as Hunger's", () => {
	const choices = [{ name: 'Use Current', value: 'current_hunger' }, ...numbers(0, 5)];
	expect(takes(option({ choices })).chips.map((c) => c.label)).toEqual(['Use Current', '0–5']);
});

test('takes keeps a short run of numbers as separate chips', () => {
	expect(takes(option({ choices: numbers(1, 2) })).chips.map((c) => c.label)).toEqual(['1', '2']);
});

test('takes marks the default choice by its value, showing its name', () => {
	const choices = [
		{ name: 'Show', value: 'show' },
		{ name: 'Hide', value: 'hide' }
	];
	const result = takes(option({ choices, default: 'show' }));
	expect(result.chips).toEqual([
		{ label: 'Show', default: true },
		{ label: 'Hide', default: false }
	]);
	expect(result.default).toBeNull();
});

test('takes names a default inside a folded run, which has no chip of its own', () => {
	const choices = [{ name: 'None', value: 'none' }, ...numbers(1, 7)];
	expect(takes(option({ choices, default: 3 })).default).toBe('3');
});

test.each([
	['a number', option({ type: 4, default: 100 }), '100'],
	['true/false', option({ type: 5, default: false }), 'false'],
	['text, often an internal value', option({ default: '19700101' }), null],
	['a choice that matches nothing', option({ choices: numbers(0, 1), default: 'x' }), null]
])('takes shows the default of %s', (_, given, shown) => {
	expect(takes(given).default).toBe(shown);
});

test("takes marks a default choice whose value's type differs", () => {
	const choices = [
		{ name: 'One', value: 1 },
		{ name: 'Two', value: '2' }
	];
	expect(takes(option({ choices, default: '1' })).chips.map((c) => c.default)).toEqual([
		true,
		false
	]);
	expect(takes(option({ choices, default: 2 })).chips.map((c) => c.default)).toEqual([false, true]);
	expect(takes(option({ choices: numbers(0, 5), default: '3' })).default).toBe('3');
});
