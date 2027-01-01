import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';
import { detachStation, insertStationsBetween } from './topology';

/**
 * Move a station to between two consecutive stations of any branch
 * (including its own), in one bulk topology update. The station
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
export const moveStationToBranch = (stationId: string, where: number, from: string, to: string) => {
    return (dispatch: RootDispatch, getState: () => RootState): boolean => {
        const branches = getState().helper.branches;
        const branch = branches[where];
        const sourceBranch = branches.find(b => b.slice(1, -1).includes(stationId));
        const stationList = getState().param.stn_list;
        const station = stationList[stationId];

        if (!branch || !sourceBranch || !station || from === stationId || to === stationId) {
            return false;
        }
        const stationIndex = sourceBranch.indexOf(stationId);
        const fromIndex = branch.indexOf(from);
        if (fromIndex < 0 || branch[fromIndex + 1] !== to) {
            return false;
        }
        const prev = sourceBranch[stationIndex - 1];
        const next = sourceBranch[stationIndex + 1];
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

        const detached = detachStation(stationList, stationId);
        const moved = insertStationsBetween(detached, from, to, [{ id: stationId, info: station }]);

        dispatch(setStationsBulk(moved));
        return true;
    };
};
