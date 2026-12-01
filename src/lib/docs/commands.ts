import type { CommandChoice, CommandOption, SlashCommand } from '#lib/types.ts';

/** A command that runs, rather than a group: `/roll`, or `/character display`. */
export interface RunnableCommand {
	name: string; // The full name, without the slash: 'character display'
	description: string;
	options: CommandOption[];
}

/** Every command that runs, in the bot's order: each command, or its subcommands. */
export const runnableCommands = (commands: SlashCommand[]): RunnableCommand[] =>
	commands.flatMap((command): RunnableCommand[] => {
		const runnable: RunnableCommand[] = [];
		const options: CommandOption[] = [];
		for (const option of command.options) {
			if (option.type === 1) {
				runnable.push({ ...option, name: `${command.name} ${option.name}` });
			} else if (option.type === 2) {
				for (const sub of option.options) {
					runnable.push({ ...sub, name: `${command.name} ${option.name} ${sub.name}` });
				}
			} else {
				options.push(option);
			}
		}
		// Discord doesn't mix subcommands and options, so a command is one or the other
		return runnable.length ? runnable : [{ ...command, options }];
	});

/** One of an option's choices as the card shows it: a choice, or a run of numbers ("0–5"). */
export interface Chip {
	label: string;
	default: boolean;
}

/** What an option takes, in plain words. */
export interface Takes {
	label: string; // 'Text', 'Number, 0–10', 'One of', …
	chips: Chip[];
	default: string | null; // Shown after the label, when no chip marks it
}

/** The shortest run of consecutive numbers that becomes one chip. */
const MIN_RUN = 3;

/** A choice that's just a whole number, named as itself (Hunger's 0 to 5). */
const numberOf = (choice: CommandChoice): number | null =>
	/^-?\d+$/.test(choice.name) && String(choice.value) === choice.name ? Number(choice.name) : null;

/** A number as printed, with a real minus sign. */
const show = (n: number): string => (n < 0 ? `−${-n}` : String(n));

/** A range of numbers: "0–10", or "−10 to 10", since a dash beside a minus reads badly. */
const range = (min: number, max: number): string =>
	min < 0 ? `${show(min)} to ${show(max)}` : `${show(min)}–${show(max)}`;

/** The numbers an option allows, when it sets a limit: ", 0–10". */
const limits = (min?: number, max?: number): string => {
	if (min !== undefined && max !== undefined) return `, ${range(min, max)}`;
	if (min !== undefined) return `, ${show(min)} or more`;
	if (max !== undefined) return `, up to ${show(max)}`;
	return '';
};

/**
 * The choices as the card groups them: each run of at least `MIN_RUN` consecutive numbers
 * together, every other choice alone.
 */
const group = (choices: CommandChoice[]): CommandChoice[][] => {
	const runs: CommandChoice[][] = [];
	for (const choice of choices) {
		const run = runs.at(-1);
		const n = numberOf(choice);
		const end = run ? numberOf(run[run.length - 1]) : null;
		if (run && n !== null && end !== null && n === end + 1) {
			run.push(choice);
		} else {
			runs.push([choice]);
		}
	}
	return runs.flatMap((run) => (run.length >= MIN_RUN ? [run] : run.map((c) => [c])));
};

/** A run's numbers, first and last. A run of more than one choice is all numbers. */
const bounds = (run: CommandChoice[]): [number, number] => [
	Number(run[0].name),
	Number(run[run.length - 1].name)
];

/** Discord's type, in plain words. */
const TYPE_LABELS: Record<CommandOption['type'], string> = {
	3: 'Text',
	4: 'Number',
	5: 'True/false',
	6: 'Server member',
	7: 'Channel',
	8: 'Role',
	9: 'Member or role',
	10: 'Number',
	11: 'File'
};

/**
 * What an option takes, in plain words. A default shows only where it reads as the user would
 * give it: a choice, a number, or true/false. A text default is often the bot's internal value
 * (`spc`'s '0', `statistics`' '19700101'), so it's left out.
 */
export const takes = (option: CommandOption): Takes => {
	const { type, choices, default: fallback } = option;

	if (choices.length) {
		// By text, in case the default comes as '1' for a choice of 1, or the other way round
		const chosen =
			fallback === null ? undefined : choices.find((c) => String(c.value) === String(fallback));
		const runs = group(choices);
		// Nothing but one run of numbers: a number, not a list of them
		if (runs.length === 1 && runs[0].length > 1) {
			return {
				label: `Number${limits(...bounds(runs[0]))}`,
				chips: [],
				default: chosen?.name ?? null
			};
		}
		const chips = runs.map((run) => ({
			label: run.length > 1 ? range(...bounds(run)) : run[0].name,
			default: run.length === 1 && run[0] === chosen
		}));
		// A default inside a run has no chip of its own to mark
		const marked = chips.some((c) => c.default);
		return { label: 'One of', chips, default: chosen && !marked ? chosen.name : null };
	}

	switch (type) {
		case 3:
			if (option.autocomplete && option.name === 'character') {
				return { label: 'Character name', chips: [], default: null };
			}
			return {
				label: option.max_length ? `Text, up to ${option.max_length} characters` : 'Text',
				chips: [],
				default: null
			};
		case 4:
		case 10:
			return {
				label: `Number${limits(option.min_value, option.max_value)}`,
				chips: [],
				default: typeof fallback === 'number' ? show(fallback) : null
			};
		case 5:
			return {
				label: TYPE_LABELS[type],
				chips: [],
				default: typeof fallback === 'boolean' ? String(fallback) : null
			};
		default:
			return { label: TYPE_LABELS[type], chips: [], default: null };
	}
};
