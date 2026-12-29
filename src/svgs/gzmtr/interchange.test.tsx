import { MonoColour } from '@railmapgen/rmg-palette-resources';
import { screen } from '@testing-library/react';
import { vi } from 'vitest';
import {
    GUANGDONG_INTERCITY_NAME,
    GUANGDONG_INTERCITY_THEME,
    isGuangdongIntercity,
    StationState,
} from '../../constants/constants';
import { render } from '../../test-utils';
import IntGroup, { getInterchangePositions } from './interchange';

// LineIcon measures its text with getBBox, which jsdom does not implement.
(SVGElement.prototype as any).getBBox = vi.fn().mockReturnValue({ x: 0, y: 0, width: 20, height: 10 });

describe('getInterchangePositions', () => {
    it('centres an incomplete final row', () => {
        expect(getInterchangePositions(3, 2, 0)).toEqual([
            { x: -24.5, y: 0 },
            { x: 24.5, y: 0 },
            { x: 0, y: 28 },
        ]);
    });

    it('uses the same spacing for rows and columns and reverses rows for rotated ticks', () => {
        expect(getInterchangePositions(4, 2, 180)).toEqual([
            { x: -24.5, y: 0 },
            { x: 24.5, y: 0 },
            { x: -24.5, y: -28 },
            { x: 24.5, y: -28 },
        ]);
    });
});

describe('Guangdong Intercity interchange', () => {
    it('is recognised by its hardcoded name pair only', () => {
        expect(isGuangdongIntercity({ theme: GUANGDONG_INTERCITY_THEME, name: GUANGDONG_INTERCITY_NAME })).toBe(true);
        // manually named before this feature existed, with any colour
        expect(isGuangdongIntercity({ name: ['城际', 'Intercity'] })).toBe(true);
        expect(
            isGuangdongIntercity({ theme: GUANGDONG_INTERCITY_THEME, name: ['广清城际', 'Guangqing Intercity'] })
        ).toBe(false);
        expect(isGuangdongIntercity({ name: ['2号线', 'Line 2'] })).toBe(false);
    });

    it('renders the intercity badge instead of a normal line icon', () => {
        render(
            <svg>
                <title>Test SVG</title>
                <IntGroup
                    intInfos={[
                        { theme: GUANGDONG_INTERCITY_THEME, name: GUANGDONG_INTERCITY_NAME },
                        { theme: ['guangzhou', 'gz2', '#00629B', MonoColour.white], name: ['2号线', 'Line 2'] },
                    ]}
                    stnState={StationState.FUTURE}
                    tickRotation={0}
                    columns={1}
                />
            </svg>
        );

        expect(screen.getByText('城际')).toBeInTheDocument();
        expect(screen.getByText('Intercity')).toBeInTheDocument();
        // LineIcon splits the digit from the Chinese name
        expect(screen.getByText('号线')).toBeInTheDocument();
        expect(screen.getByText('Line 2')).toBeInTheDocument();
    });
});
