import type { RunnableCommand } from './commands';
import type { Attachment } from 'svelte/attachments';

/** A piece of an example's value: literal text, or a placeholder to fill in (`<POOL>`, `[SPEC2]`). */
export interface ValuePart {
	text: string;
	placeholder: 'required' | 'optional' | null;
}

/** One option in an example, as typed. */
export interface ExampleArg {
	name: string;
	value: string;
	parts: ValuePart[];
}

/** A command as typed in the docs (`/macro create name:hunt pool:resolve+medicine`), read apart. */
export interface CommandExample {
	/** The whole line, as written */
	text: string;
	command: RunnableCommand;
	args: ExampleArg[];
}

const PLACEHOLDER = /(<[^<>]+>|\[[^[\]]+\])/;

/** A value split into its literal text and its placeholders. */
export const valueParts = (value: string): ValuePart[] =>
	value
		.split(PLACEHOLDER)
		// Split by a capturing pattern, the odd pieces are the placeholders it matched
		.map((text, i): ValuePart => ({
			text,
			placeholder: i % 2 === 0 ? null : text.startsWith('<') ? 'required' : 'optional'
		}))
		.filter((part) => part.text);

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Read an example command against the bot's commands: the command (the longest name the
 * line starts with), then each `option:value`. An option's value runs until the next of the
 * command's own option names, so values may hold spaces (`comment:Nadea hunts mortuaries`).
 * Null when the line names no command, has text that isn't an option, or is several lines.
 */
export const parseExample = (
	text: string,
	commands: Map<string, RunnableCommand>
): CommandExample | null => {
	const line = text.trim().replace(/[^\S\n]+/g, ' ');
	if (!line.startsWith('/') || line.includes('\n')) return null;

	const words = line.slice(1).split(' ');
	let command: RunnableCommand | undefined;
	let rest = '';
	for (let n = Math.min(words.length, 3); n > 0 && !command; n--) {
		command = commands.get(words.slice(0, n).join(' '));
		rest = words.slice(n).join(' ');
	}
	if (!command) return null;
	if (!rest) return { text: line, command, args: [] };
	if (!command.options.length) return null;

	const names = command.options.map((o) => escapeRegExp(o.name)).join('|');
	const pieces = rest.split(new RegExp(`(?:^| )(${names}):`));
	// The text before the first option, which must be nothing
	if (pieces[0] !== '') return null;

	const args: ExampleArg[] = [];
	for (let i = 1; i < pieces.length; i += 2) {
		const value = pieces[i + 1].trim();
		args.push({ name: pieces[i], value, parts: valueParts(value) });
	}
	return { text: line, command, args };
};

const escapeHtml = (text: string): string =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON_ATTRS =
	'xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
// Lucide's copy and check icons
const COPY_ICON = `<svg class="copy-idle" ${ICON_ATTRS}><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
const CHECK_ICON = `<svg class="copy-done" ${ICON_ATTRS}><path d="M20 6 9 17l-5-5"/></svg>`;

/** A value's HTML: its text, with placeholders as slots. */
const valueHtml = (parts: ValuePart[]): string =>
	parts
		.map(({ text, placeholder }) =>
			placeholder
				? `<span class="slot"${placeholder === 'optional' ? ' data-optional' : ''}>${escapeHtml(text.slice(1, -1))}</span>`
				: escapeHtml(text)
		)
		.join('');

/**
 * An example as Discord shows a command being filled in: the command, then each option as a
 * pill of its name and value. Its copy button copies the line as typed (see `copyExamples`).
 * Styled by `.command-example` in app.css.
 */
export const exampleHtml = (example: CommandExample): string => {
	const pills = example.args
		.map(
			(arg) =>
				`<span class="pill"><span class="pill-name">${escapeHtml(arg.name)}</span><span class="pill-value">${valueHtml(arg.parts)}</span></span>`
		)
		.join('');
	const name = `<span class="command"><span class="slash">/</span>${escapeHtml(example.command.name)}</span>`;
	const copy = `<button type="button" class="copy" data-copy="${escapeHtml(example.text)}" aria-label="Copy command" title="Copy">${COPY_ICON}${CHECK_ICON}</button>`;
	return `<div class="command-example not-prose"><div class="line">${name}${pills}</div>${copy}</div>`;
};

/**
 * Makes the examples' copy buttons copy, by one listener on the element holding them. A
 * copied button shows a check for a moment (`data-copied`).
 */
export const copyExamples: Attachment<HTMLElement> = (root) => {
	const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
	const onclick = async (event: MouseEvent) => {
		const button = (event.target as Element).closest<HTMLElement>('button[data-copy]');
		if (!button || !root.contains(button)) return;
		// No clipboard outside secure contexts (http but localhost), or refused: no check mark
		try {
			await navigator.clipboard.writeText(button.dataset.copy ?? '');
		} catch {
			return;
		}
		button.dataset.copied = '';
		button.setAttribute('aria-label', 'Copied');
		clearTimeout(timers.get(button));
		timers.set(
			button,
			setTimeout(() => {
				delete button.dataset.copied;
				button.setAttribute('aria-label', 'Copy command');
			}, 1500)
		);
	};
	root.addEventListener('click', onclick);
	return () => {
		root.removeEventListener('click', onclick);
		timers.forEach((timer) => clearTimeout(timer));
	};
};
