import { screen } from '@testing-library/react';
import { vi } from 'vitest';
import { render } from '../../test-utils';
import { CurrentStationSecondaryName } from './current-station-name';

const mockGetBBox = vi.fn();
(SVGElement.prototype as any).getBBox = mockGetBBox;

describe('CurrentStationSecondaryName', () => {
    it('recalculates parenthesis position when the secondary name changes', () => {
        mockGetBBox
            .mockReturnValueOnce({ x: -30, width: 60 } as DOMRect)
            .mockReturnValueOnce({ x: -60, width: 120 } as DOMRect);

        const { rerender } = render(
            <svg>
                <title>Test SVG</title>
                <CurrentStationSecondaryName secondaryName={{ zh: '1号航站楼', en: 'Terminal 1' }} />
            </svg>
        );
        expect(screen.getByText('(')?.getAttribute('x')).toBe('-33');
        expect(screen.getByText(')')?.getAttribute('x')).toBe('33');

        rerender(
            <svg>
                <title>Test SVG</title>
                <CurrentStationSecondaryName
                    secondaryName={{ zh: '广州白云国际机场', en: 'Guangzhou Baiyun International Airport' }}
                />
            </svg>
        );
        expect(mockGetBBox).toBeCalledTimes(2);
        expect(screen.getByText('(')?.getAttribute('x')).toBe('-63');
        expect(screen.getByText(')')?.getAttribute('x')).toBe('63');
    });
});
