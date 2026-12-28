import { getInterchangePositions } from './interchange';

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
