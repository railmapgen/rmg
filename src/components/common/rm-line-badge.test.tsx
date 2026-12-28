import { MonoColour } from '@railmapgen/rmg-palette-resources';
import { screen } from '@testing-library/react';
import { render } from '../../test-utils';
import RMLineBadge from './rm-line-badge';

describe('RMLineBadge', () => {
    it('keeps a single-digit badge square with rounded corners', () => {
        render(<RMLineBadge name="1" fg={MonoColour.white} bg="#E2231A" />);

        const badge = screen.getByText('1').parentElement;
        expect(badge).not.toBeNull();
        if (!badge) throw new Error('Expected the single-digit label to be inside its badge');
        expect(badge).toHaveAttribute('style', expect.stringContaining('min-width: var(--badge-height)'));
        expect(badge).not.toHaveAttribute('data-circle');
    });
});
