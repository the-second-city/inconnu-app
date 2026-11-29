import { render, screen } from '@testing-library/svelte';
import { expect, test } from 'vitest';

import DiscordIcon from './DiscordIcon.svelte';

test('is decorative, in the text color, by default', () => {
	const { container } = render(DiscordIcon);

	const svg = container.querySelector('svg');
	expect(svg).toHaveAttribute('aria-hidden', 'true');
	expect(svg).toHaveAttribute('fill', 'currentColor');
	expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test('takes a color and size', () => {
	const { container } = render(DiscordIcon, { color: '#5865F2', size: 32 });

	const svg = container.querySelector('svg');
	expect(svg).toHaveAttribute('fill', '#5865F2');
	expect(svg).toHaveAttribute('width', '32');
	expect(svg).toHaveAttribute('height', '32');
	// Inline as well, so a Skeleton button's icon sizing doesn't shrink it
	expect(svg).toHaveStyle({ width: '32px', height: '32px' });
});

test('a title names it', () => {
	render(DiscordIcon, { title: 'Discord' });

	expect(screen.getByRole('img', { name: 'Discord' })).toBeInTheDocument();
});
