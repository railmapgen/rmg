import { render } from '../test-utils';
import SuperscriptText from './superscript-text';

describe('SuperscriptText', () => {
    it('renders a plain name as plain text without tspans', () => {
        const { container } = render(
            <svg>
                <title>Test SVG</title>
                <text>
                    <SuperscriptText text="Tiyu Xilu" />
                </text>
            </svg>
        );
        expect(container.querySelector('text')?.textContent).toBe('Tiyu Xilu');
        expect(container.querySelectorAll('tspan')).toHaveLength(0);
    });

    it('renders superscript as a smaller, raised tspan and restores the baseline', () => {
        const { container } = render(
            <svg>
                <title>Test SVG</title>
                <text fontSize={20}>
                    <SuperscriptText text="Jianshe 6^{th} Road" />
                </text>
            </svg>
        );
        const tspans = container.querySelectorAll('tspan');
        expect([...tspans].map(tspan => tspan.textContent)).toEqual(['Jianshe 6', 'th', ' Road']);
        expect(tspans[1].getAttribute('font-size')).toBe('65%');
        expect(tspans[1].getAttribute('dy')).toBe('-0.43em');
        expect(tspans[2].getAttribute('dy')).toBe('0.28em');
        expect(container.querySelector('text')?.textContent).toBe('Jianshe 6th Road');
    });

    it('renders malformed markup literally', () => {
        const { container } = render(
            <svg>
                <title>Test SVG</title>
                <text>
                    <SuperscriptText text="Jianshe 6^{th Road" />
                </text>
            </svg>
        );
        expect(container.querySelector('text')?.textContent).toBe('Jianshe 6^{th Road');
        expect(container.querySelectorAll('tspan')).toHaveLength(0);
    });
});
