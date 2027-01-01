import type { BranchStyle, StationDict } from '../../constants/constants';
import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';

/**
 * Move a station within its branch to between two other consecutive
 * stations of the same branch, in one bulk topology update. The station
 * keeps its ID and all its details; only adjacency changes.
 *
 * Only plain inner stations can move: exactly one parent and one child,
 * so branching stations (diverge/converge points) stay put. Branch
 * handles follow the first/last station of the branch when the moved
 * station leaves or enters that position.
 *
 * Returns false, leaving the station list unchanged, when the station
 * or target gap is no longer valid or the move would be a no-op.
 */
export const moveStationWithinBranch = (where: number, stationId: string, from: string, to: string) => {
    return (dispatch: RootDispatch, getState: () => RootState): boolean => {
        const branch = getState().helper.branches[where];
        const stationList = getState().param.stn_list;
        const station = stationList[stationId];

        if (!branch || !station || from === stationId || to === stationId) {
            return false;
        }
        const stationIndex = branch.indexOf(stationId);
        const fromIndex = branch.indexOf(from);
        if (stationIndex <= 0 || stationIndex >= branch.length - 1 || fromIndex < 0 || branch[fromIndex + 1] !== to) {
            return false;
        }
        const prev = branch[stationIndex - 1];
        const next = branch[stationIndex + 1];
        if (
            station.parents.length !== 1 ||
            station.children.length !== 1 ||
            station.parents[0] !== prev ||
            station.children[0] !== next ||
            !stationList[from]?.children.includes(to) ||
            !stationList[to]?.parents.includes(from)
        ) {
            return false;
        }

        // Remove the station: prev -> next, branch handles follow.
        const removed: StationDict = {
            ...stationList,
            [prev]: {
                ...stationList[prev],
                children: stationList[prev].children.map(id => (id === stationId ? next : id)),
                branch: {
                    left: stationList[prev].branch?.left,
                    right:
                        stationList[prev].branch?.right?.[1] === stationId
                            ? (stationList[prev].branch?.right?.with(1, next) as [BranchStyle, string])
                            : stationList[prev].branch?.right,
                },
            },
            [next]: {
                ...stationList[next],
                parents: stationList[next].parents.map(id => (id === stationId ? prev : id)),
                branch: {
                    left:
                        stationList[next].branch?.left?.[1] === stationId
                            ? (stationList[next].branch?.left?.with(1, prev) as [BranchStyle, string])
                            : stationList[next].branch?.left,
                    right: stationList[next].branch?.right,
                },
            },
        };

        // Insert between from and to in the intermediate list, so moving
        // next to the original neighbours still lands correctly.
        const moved: StationDict = {
            ...removed,
            [from]: {
                ...removed[from],
                children: removed[from].children.map(id => (id === to ? stationId : id)),
                branch: {
                    left: removed[from].branch?.left,
                    right:
                        removed[from].branch?.right?.[1] === to
                            ? (removed[from].branch?.right?.with(1, stationId) as [BranchStyle, string])
                            : removed[from].branch?.right,
                },
            },
            [to]: {
                ...removed[to],
                parents: removed[to].parents.map(id => (id === from ? stationId : id)),
                branch: {
                    left:
                        removed[to].branch?.left?.[1] === from
                            ? (removed[to].branch?.left?.with(1, stationId) as [BranchStyle, string])
                            : removed[to].branch?.left,
                    right: removed[to].branch?.right,
                },
            },
            [stationId]: { ...station, parents: [from], children: [to] },
        };

        dispatch(setStationsBulk(moved));
        return true;
    };
};
