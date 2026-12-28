import { vi } from 'vitest';
import { BranchStyle, type StationDict } from '../../constants/constants';
import { createTestStore } from '../../setupTests';
import { getBranches } from '../helper/graph-theory-util';
import rootReducer, { type RootStore } from '../index';
import {
    addStation,
    addStationToExistingBranch,
    getNewBranchAllowedEnds,
    verifyNewBranchEnds,
} from './add-station-action';

vi.mock('nanoid', () => ({
    nanoid: () => 'testId',
}));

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
