import { RmgStyle } from '../constants/constants';
import { setStyle } from '../redux/param/param-slice';
import { createTestStore } from '../setupTests';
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
        // Default test style is MTR: English names sit on the middle
        // baseline (shift ~0.26em), so the alphabetic-pinned superscript
        // only needs the remaining 0.02em of the 0.28em raise.
        expect(tspans[1].getAttribute('dominant-baseline')).toBe('alphabetic');
        expect(tspans[1].getAttribute('dy')).toBe('-0.03em');
        expect(tspans[2].getAttribute('dy')).toBe('0.02em');
        expect(container.querySelector('text')?.textContent).toBe('Jianshe 6th Road');
    });

    it('adjusts dy for alphabetic-baseline styles and central-baseline Chinese', () => {
        const renderInStyle = (style: RmgStyle, text: string) => {
            const store = createTestStore();
            store.dispatch(setStyle(style));
            const { container } = render(
                <svg>
                    <title>Test SVG</title>
                    <text fontSize={20}>
                        <SuperscriptText text={text} />
                    </text>
                </svg>,
                { store }
            );
            return container.querySelectorAll('tspan')[1].getAttribute('dy');
        };
        // SHMetro leaves names on the alphabetic baseline: full 0.28em raise.
        expect(renderInStyle(RmgStyle.SHMetro, 'Jianshe 6^{th} Road')).toBe('-0.43em');
        // GZMTR Chinese names use dominant-baseline central (shift
        // ~0.36em, more than the raise): dy pushes back down.
        expect(renderInStyle(RmgStyle.GZMTR, '建设6^{th}马路')).toBe('0.12em');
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
