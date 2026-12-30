import { nanoid } from 'nanoid';
import { BranchStyle, type StationDict } from '../../constants/constants';
import { getYShareMTR } from '../../methods';
import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';
import { initStationInfo } from './util';

export const MAX_STATIONS_TO_ADD = 50;

/**
 * Splice a chain of new stations into the existing reciprocal edge
 * `from -> to`, in line order. Branch handles only move at the two ends of
 * the splice: `from`'s `branch.right` (when it pointed at `to`) now points
 * at the first new station, and `to`'s `branch.left` (when it pointed at
 * `from`) now points at the last new station. Every intermediate new
 * station has exactly one parent and one child, so the DAG shape is
 * unchanged apart from the lengthened path. Callers must verify the edge
 * is reciprocal before splicing, and apply the result as one bulk update.
 */
const spliceStationsBetween = (stationList: StationDict, from: string, to: string, newIds: string[]): StationDict => {
    const firstNewId = newIds[0];
    const lastNewId = newIds[newIds.length - 1];

    return {
        ...stationList,
        [from]: {
            ...stationList[from],
            children: stationList[from].children.map(id => (id === to ? firstNewId : id)),
            branch: {
                left: stationList[from].branch?.left,
                right:
                    stationList[from].branch?.right?.[1] === to
                        ? (stationList[from].branch?.right?.with(1, firstNewId) as [BranchStyle, string])
                        : stationList[from].branch?.right,
            },
        },
        [to]: {
            ...stationList[to],
            parents: stationList[to].parents.map(id => (id === from ? lastNewId : id)),
            branch: {
                left:
                    stationList[to].branch?.left?.[1] === from
                        ? (stationList[to].branch?.left?.with(1, lastNewId) as [BranchStyle, string])
                        : stationList[to].branch?.left,
                right: stationList[to].branch?.right,
            },
        },
        ...Object.fromEntries(
            newIds.map((newId, index) => [
                newId,
                {
                    ...initStationInfo(newId),
                    parents: [index === 0 ? from : newIds[index - 1]],
                    children: [index === newIds.length - 1 ? to : newIds[index + 1]],
                },
            ])
        ),
    };
};

export const addStation = (where: `${number}` | 'new', from: string, to: string, position?: 'upper' | 'lower') => {
    return (dispatch: RootDispatch, getState: () => RootState): string | false => {
        const stationList = getState().param.stn_list;
        if (!stationList[from] || !stationList[to]) {
            return false;
        }
        if (where !== 'new' && (!stationList[from].children.includes(to) || !stationList[to].parents.includes(from))) {
            return false;
        }

        // get new id
        let newId = nanoid(6);
        while (newId in stationList) {
            newId = nanoid(6);
        }
        const newStationInfo = initStationInfo(newId);

        if (where !== 'new') {
            dispatch(setStationsBulk(spliceStationsBetween(stationList, from, to, [newId])));
            return newId;
        } else {
            if (!position) {
                return false;
            }

            const nextStationList = {
                ...stationList,
                [from]: {
                    ...stationList[from],
                    children:
                        position === 'upper'
                            ? [newId, stationList[from].children[0]]
                            : [stationList[from].children[0], newId],
                    branch: {
                        left: stationList[from].branch?.left,
                        right: [BranchStyle.through, newId] as [BranchStyle, string],
                    },
                },
                [to]: {
                    ...stationList[to],
                    parents:
                        position === 'upper'
                            ? [newId, stationList[to].parents[0]]
                            : [stationList[to].parents[0], newId],
                    branch: {
                        left: [BranchStyle.through, newId] as [BranchStyle, string],
                        right: stationList[to].branch?.right,
                    },
                },
                [newId]: {
                    ...newStationInfo,
                    parents: [from],
                    children: [to],
                },
            };
            dispatch(setStationsBulk(nextStationList));
            return newId;
        }
    };
};

/**
 * Add `count` new stations between two consecutive stations of an existing
 * main line or branch, as one chain in a single bulk topology update.
 * Returns the new station IDs in line order, or `false` (leaving the
 * station list unchanged) when the count is invalid, `from`/`to` are no
 * longer consecutive stations of the selected branch, or they no longer
 * form a reciprocal edge.
 */
export const addStationsBetween = (where: number, from: string, to: string, count: number) => {
    return (dispatch: RootDispatch, getState: () => RootState): false | string[] => {
        if (!Number.isInteger(count) || count < 1 || count > MAX_STATIONS_TO_ADD) {
            return false;
        }

        const branch = getState().helper.branches[where];
        if (!branch || branch.length < 2) {
            return false;
        }

        const fromIndex = branch.indexOf(from);
        if (fromIndex < 0 || branch[fromIndex + 1] !== to) {
            return false;
        }

        const stationList = getState().param.stn_list;
        if (
            !stationList[from] ||
            !stationList[to] ||
            !stationList[from].children.includes(to) ||
            !stationList[to].parents.includes(from)
        ) {
            return false;
        }

        const takenIds = new Set(Object.keys(stationList));
        const newIds: string[] = [];
        while (newIds.length < count) {
            const newId = nanoid(6);
            if (!takenIds.has(newId)) {
                takenIds.add(newId);
                newIds.push(newId);
            }
        }

        dispatch(setStationsBulk(spliceStationsBetween(stationList, from, to, newIds)));
        return newIds;
    };
};

/**
 * Add `count` new stations to an existing main line or branch, as one chain
 * before or after the pivot station. Kept for callers that still think in
 * pivot terms; the modal selects an edge directly via `addStationsBetween`.
 */
export const addStationsToExistingBranch = (
    where: number,
    preposition: 'before' | 'after',
    pivot: string,
    count: number
) => {
    return (dispatch: RootDispatch, getState: () => RootState): false | string[] => {
        const branch = getState().helper.branches[where];

        if (!branch || branch.length < 3) {
            return false;
        }

        const pivotIndex = branch.indexOf(pivot);
        if (pivotIndex <= 0 || pivotIndex >= branch.length - 1) {
            return false;
        }

        const from = preposition === 'before' ? branch[pivotIndex - 1] : pivot;
        const to = preposition === 'before' ? pivot : branch[pivotIndex + 1];
        return dispatch(addStationsBetween(where, from, to, count));
    };
};

export const addStationToExistingBranch = (where: number, preposition: 'before' | 'after', pivot: string) => {
    return (dispatch: RootDispatch): false | string => {
        const result = dispatch(addStationsToExistingBranch(where, preposition, pivot, 1));
        return result ? result[0] : false;
    };
};

export const getNewBranchAllowedEnds = () => {
    return (_dispatch: RootDispatch, getState: () => RootState): string[] => {
        const stationList = getState().param.stn_list;
        const branches = getState().helper.branches;

        return branches[0].filter(id => {
            const isTwoSidedBranchOut = stationList[id].parents.length + stationList[id].children.length === 4;
            const isYShare0 = getYShareMTR(id, stationList) === 0;

            return !isTwoSidedBranchOut && isYShare0;
        });
    };
};

export const verifyNewBranchEnds = (from: string, to: string) => {
    return (_dispatch: RootDispatch, getState: () => RootState): string => {
        const stationList = getState().param.stn_list;
        const branches = getState().helper.branches;

        // should be included in main line
        if (!branches[0].includes(from) || !branches[0].includes(to)) {
            return 'Branch should end at main line';
        }

        // from should come before to
        if (branches[0].indexOf(from) >= branches[0].indexOf(to)) {
            return 'Not in correct order';
        }

        // should not from linestart to lineend
        if (from === 'linestart' && to === 'lineend') {
            return 'Should not be parallel to main line';
        }

        // should not be open jaw from the first station
        if (from === 'linestart' && branches[0].indexOf(to) === 1) {
            return 'Branch should not be open jaw from the first station';
        }

        // should not be open jaw from the last station
        if (to === 'lineend' && branches[0].indexOf(from) === branches[0].length - 2) {
            return 'Branch should not be open jaw from the last station';
        }

        // from has one child, to has one parent
        if (stationList[from].children.length > 1 || stationList[to].parents.length > 1) {
            return 'Branch already exist';
        }

        // end station won't be a middle station of any branch except main line
        const isExistBranchIncludesEndStation = branches
            .slice(1)
            .some(branch => branch.slice(1, -1).includes(from) || branch.slice(1, -1).includes(to));
        if (isExistBranchIncludesEndStation) {
            return 'Cannot branch out from existing branch';
        }

        // stations between both ends should be stations which isn't branching out
        const isStationsBetweenNotBranchOut = branches[0]
            .slice(branches[0].indexOf(from) + 1, branches[0].indexOf(to))
            .every(id => stationList[id].parents.length === 1 && stationList[id].children.length === 1);
        if (!isStationsBetweenNotBranchOut) {
            return 'One or more stations between both ends are branching out';
        }

        return '';
    };
};
