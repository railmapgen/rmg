import { nanoid } from 'nanoid';
import { vi } from 'vitest';
import { BranchStyle, type StationDict } from '../../constants/constants';
import { createTestStore } from '../../setupTests';
import { getBranches } from '../helper/graph-theory-util';
import rootReducer, { type RootStore } from '../index';
import {
    addStation,
    addStationsBetween,
    addStationsToExistingBranch,
    addStationToExistingBranch,
    getNewBranchAllowedEnds,
    MAX_STATIONS_TO_ADD,
    verifyNewBranchEnds,
} from './add-station-action';

vi.mock('nanoid', () => ({
    nanoid: vi.fn(() => 'testId'),
}));

/** Make the mocked nanoid return new1, new2, ... for multi-station inserts. */
const mockSequentialIds = () => {
    let next = 0;
    vi.mocked(nanoid).mockImplementation(() => `new${++next}`);
};

const mockStationList = {
    linestart: {
        parents: [],
        children: ['stn0'],
    },
    stn0: {
        parents: ['linestart'],
        children: ['stn1', 'stn5'],
        branch: { right: [BranchStyle.through, 'stn5'] },
    },
    stn1: {
        parents: ['stn0'],
        children: ['stn2'],
    },
    stn2: {
        parents: ['stn1', 'stn5'],
        children: ['stn3'],
        branch: { left: [BranchStyle.through, 'stn5'] },
    },
    stn3: {
        parents: ['stn2'],
        children: ['stn4'],
    },
    stn4: {
        parents: ['stn3'],
        children: ['lineend'],
    },
    stn5: {
        parents: ['stn0'],
        children: ['stn2'],
    },
    lineend: {
        parents: ['stn4'],
        children: [],
    },
} as any as StationDict;

const branches = getBranches(mockStationList);

const realStore = rootReducer.getState();
let mockStore: RootStore;
const getMockStore = () =>
    createTestStore({
        param: {
            ...realStore.param,
            stn_list: mockStationList,
        },
        helper: {
            ...realStore.helper,
            branches,
        },
    });

describe('Unit tests for addStation action', () => {
    beforeEach(() => {
        mockStore = getMockStore();
        vi.mocked(nanoid).mockReset();
        vi.mocked(nanoid).mockImplementation(() => 'testId');
    });

    it('Can add station in main line as expected', () => {
        /**
         *             v
         * stn0 - stn1 - stn2 - stn3 - stn4
         *      \      /
         *        stn5
         */
        const result = mockStore.dispatch(addStation('0', 'stn1', 'stn2'));
        expect(result).toBeTruthy();

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn1.children).toEqual(['testId']);
        expect(newStationList.stn2.parents).toEqual(['testId', 'stn5']);
        expect(newStationList.stn2.branch?.left?.[1]).toEqual('stn5');
        expect(newStationList.testId.parents).toEqual(['stn1']);
        expect(newStationList.testId.children).toEqual(['stn2']);
    });

    it('Rejects adding between non-adjacent stations', () => {
        const originalStationList = mockStore.getState().param.stn_list;

        const result = mockStore.dispatch(addStation('0', 'stn0', 'stn2'));

        expect(result).toBe(false);
        expect(mockStore.getState().param.stn_list).toEqual(originalStationList);
    });

    it('Rejects a pivot that is not in the selected branch', () => {
        const originalStationList = mockStore.getState().param.stn_list;

        const result = mockStore.dispatch(addStationToExistingBranch(1, 'after', 'stn1'));

        expect(result).toBe(false);
        expect(mockStore.getState().param.stn_list).toEqual(originalStationList);
    });

    it('Rejects insertion when the selected branch no longer has a reciprocal edge', () => {
        const store = createTestStore({
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
            helper: {
                ...realStore.helper,
                branches: [...branches, ['stn3', 'lineend']],
            },
        });
        const before = store.getState().param.stn_list;

        const result = store.dispatch(addStationToExistingBranch(1, 'after', 'stn1'));

        expect(result).toBe(false);
        expect(store.getState().param.stn_list).toEqual(before);
    });

    it('Rejects adding a station between nodes that are not connected', () => {
        const before = mockStore.getState().param.stn_list;

        const result = mockStore.dispatch(addStation('0', 'stn1', 'stn3'));

        expect(result).toBe(false);
        expect(mockStore.getState().param.stn_list).toEqual(before);
    });

    it('Can add station before branch ends as expected', () => {
        /**
         * stn0 - stn1 - stn2 - stn3 - stn4
         *      \      / <
         *        stn5
         */
        const result = mockStore.dispatch(addStation('1', 'stn5', 'stn2'));
        expect(result).toBeTruthy();

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn5.children).toEqual(['testId']);
        expect(newStationList.stn2.parents).toEqual(['stn1', 'testId']);
        expect(newStationList.stn2.branch?.left?.[1]).toEqual('testId');
        expect(newStationList.testId.parents).toEqual(['stn5']);
        expect(newStationList.testId.children).toEqual(['stn2']);
    });

    it('Can add station after branch starts as expected', () => {
        /**
         * stn0 - stn1 - stn2 - stn3 - stn4
         *    > \      /
         *        stn5
         */
        const result = mockStore.dispatch(addStation('1', 'stn0', 'stn5'));
        expect(result).toBeTruthy();

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn0.children).toEqual(['stn1', 'testId']);
        expect(newStationList.stn0.branch?.right?.[1]).toEqual('testId');
        expect(newStationList.stn5.parents).toEqual(['testId']);
        expect(newStationList.testId.parents).toEqual(['stn0']);
        expect(newStationList.testId.children).toEqual(['stn5']);
    });

    it('Can add multiple stations before a pivot on the main line as one chain', () => {
        mockSequentialIds();

        const result = mockStore.dispatch(addStationsToExistingBranch(0, 'before', 'stn2', 3));
        expect(result).toEqual(['new1', 'new2', 'new3']);

        const newStationList = mockStore.getState().param.stn_list;
        // stn1 - new1 - new2 - new3 - stn2, with stn5 still joining at stn2
        expect(newStationList.stn1.children).toEqual(['new1']);
        expect(newStationList.new1.parents).toEqual(['stn1']);
        expect(newStationList.new1.children).toEqual(['new2']);
        expect(newStationList.new2.parents).toEqual(['new1']);
        expect(newStationList.new2.children).toEqual(['new3']);
        expect(newStationList.new3.parents).toEqual(['new2']);
        expect(newStationList.new3.children).toEqual(['stn2']);
        expect(newStationList.stn2.parents).toEqual(['new3', 'stn5']);
        expect(newStationList.stn2.branch?.left?.[1]).toEqual('stn5');

        // branch traversal sees the new stations contiguously, in order
        expect(getBranches(newStationList)[0]).toEqual([
            'linestart',
            'stn0',
            'stn1',
            'new1',
            'new2',
            'new3',
            'stn2',
            'stn3',
            'stn4',
            'lineend',
        ]);
    });

    it('Can add multiple stations after a pivot on the main line as one chain', () => {
        mockSequentialIds();

        const result = mockStore.dispatch(addStationsToExistingBranch(0, 'after', 'stn2', 2));
        expect(result).toEqual(['new1', 'new2']);

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn2.children).toEqual(['new1']);
        expect(newStationList.new1.parents).toEqual(['stn2']);
        expect(newStationList.new1.children).toEqual(['new2']);
        expect(newStationList.new2.parents).toEqual(['new1']);
        expect(newStationList.new2.children).toEqual(['stn3']);
        expect(newStationList.stn3.parents).toEqual(['new2']);
    });

    it('Moves branch.right to the first new station when splicing after a branch start', () => {
        mockSequentialIds();

        // branch 1 is stn0 - stn5 - stn2; before stn5 splices stn0 -> stn5,
        // where stn0's branch.right pointed at stn5
        const result = mockStore.dispatch(addStationsToExistingBranch(1, 'before', 'stn5', 2));
        expect(result).toEqual(['new1', 'new2']);

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn0.children).toEqual(['stn1', 'new1']);
        expect(newStationList.stn0.branch?.right?.[1]).toEqual('new1');
        expect(newStationList.new1.parents).toEqual(['stn0']);
        expect(newStationList.new2.children).toEqual(['stn5']);
        expect(newStationList.stn5.parents).toEqual(['new2']);
    });

    it('Moves branch.left to the last new station when splicing before a branch end', () => {
        mockSequentialIds();

        // after stn5 splices stn5 -> stn2, where stn2's branch.left pointed at stn5
        const result = mockStore.dispatch(addStationsToExistingBranch(1, 'after', 'stn5', 3));
        expect(result).toEqual(['new1', 'new2', 'new3']);

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn5.children).toEqual(['new1']);
        expect(newStationList.new3.children).toEqual(['stn2']);
        expect(newStationList.stn2.parents).toEqual(['stn1', 'new3']);
        expect(newStationList.stn2.branch?.left?.[1]).toEqual('new3');
    });

    it.each([0, -1, 1.5, Number.NaN, MAX_STATIONS_TO_ADD + 1])(
        'Rejects an invalid station count (%s) without changing state',
        count => {
            const originalStationList = mockStore.getState().param.stn_list;

            const result = mockStore.dispatch(addStationsToExistingBranch(0, 'before', 'stn2', count));

            expect(result).toBe(false);
            expect(mockStore.getState().param.stn_list).toEqual(originalStationList);
        }
    );

    it('Rejects multiple stations for a pivot outside the selected branch', () => {
        const originalStationList = mockStore.getState().param.stn_list;

        const result = mockStore.dispatch(addStationsToExistingBranch(1, 'after', 'stn1', 3));

        expect(result).toBe(false);
        expect(mockStore.getState().param.stn_list).toEqual(originalStationList);
    });

    it('Can add multiple stations between the first and last edges of a branch', () => {
        mockSequentialIds();

        // first edge of the main line: linestart -> stn0
        const first = mockStore.dispatch(addStationsBetween(0, 'linestart', 'stn0', 2));
        expect(first).toEqual(['new1', 'new2']);
        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.linestart.children).toEqual(['new1']);
        expect(newStationList.new2.children).toEqual(['stn0']);
        expect(newStationList.stn0.parents).toEqual(['new2']);
    });

    it('Can add stations between the last edge of the main line', () => {
        mockSequentialIds();

        const result = mockStore.dispatch(addStationsBetween(0, 'stn4', 'lineend', 2));
        expect(result).toEqual(['new1', 'new2']);

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn4.children).toEqual(['new1']);
        expect(newStationList.new2.children).toEqual(['lineend']);
        expect(newStationList.lineend.parents).toEqual(['new2']);
    });

    it.each([
        ['non-consecutive stations', 0, 'stn1', 'stn3'],
        ['reversed edge', 0, 'stn3', 'stn2'],
        ['edge from another branch', 1, 'stn1', 'stn2'],
        ['unknown station', 0, 'stn2', 'nope'],
    ])('Rejects adding between %s without changing state', (_label, where, from, to) => {
        const originalStationList = mockStore.getState().param.stn_list;

        const result = mockStore.dispatch(addStationsBetween(where, from, to, 3));

        expect(result).toBe(false);
        expect(mockStore.getState().param.stn_list).toEqual(originalStationList);
    });

    it('Can add station in new branch as expected', () => {
        /**
         *                        v
         *                    (testId)
         *                  /
         * stn0 - stn1 - stn2 - stn3 - stn4
         *      \      /
         *        stn5
         */
        const result = mockStore.dispatch(addStation('new', 'stn2', 'lineend', 'upper'));
        expect(result).toBeTruthy();

        const newStationList = mockStore.getState().param.stn_list;
        expect(newStationList.stn2.children).toEqual(['testId', 'stn3']);
        expect(newStationList.stn2.branch?.right?.[1]).toEqual('testId');
        expect(newStationList.lineend.parents).toEqual(['testId', 'stn4']);
        expect(newStationList.lineend.branch?.left?.[1]).toEqual('testId');
        expect(newStationList.testId.parents).toEqual(['stn2']);
        expect(newStationList.testId.children).toEqual(['lineend']);
    });

    it('Can find allowed ends for new branch as expected', () => {
        /**
         * stn0 - stn1 - stn2 - stn3 - stn4
         *      \      /
         *        stn5
         */
        const allowEnds = mockStore.dispatch(getNewBranchAllowedEnds());
        expect(allowEnds).toEqual(['linestart', 'stn0', 'stn2', 'stn3', 'stn4', 'lineend']);
    });

    it('Can reject incorrect ordering for new branch', () => {
        const result = mockStore.dispatch(verifyNewBranchEnds('stn4', 'stn2'));
        expect(result).toBe('Not in correct order');
    });

    it('Can reject open jaw from last station', () => {
        const result = mockStore.dispatch(verifyNewBranchEnds('stn4', 'lineend'));
        expect(result).toContain('open jaw');
    });
});
