import type { StationDict } from '../../constants/constants';
import { getYShareMTR } from '../../methods';
import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';
import { detachStation } from './topology';

export type StationRemovalBlockReason = 'onlyTwoStations' | 'branchesBothSides' | 'lastMainStation';

/**
 * Why a station cannot be removed, or undefined when it can.
 * Cheap enough to evaluate on selection for disabling the delete button.
 */
export const getStationRemovalBlockReason = (
    stationList: StationDict,
    stationId: string
): StationRemovalBlockReason | undefined => {
    if (!stationList[stationId]) return 'onlyTwoStations';

    const { parents, children } = stationList[stationId];
    if (Object.keys(stationList).length === 4) return 'onlyTwoStations';
    // Todo: rewrite, join two branches rather than reject?
    if (parents.length === 2 && children.length === 2) return 'branchesBothSides';

    // Reject if station is the last one on main branch.
    const isNotLastMainBranchStn = Object.keys(stationList).some(
        id => ![stationId, 'linestart', 'lineend'].includes(id) && getYShareMTR(id, stationList) === 0
    );
    if (!isNotLastMainBranchStn) return 'lastMainStation';

    return undefined;
};

/**
 * Return false when current algo can not handle this kind of station removal.
 * MUST BE CALLED AND CHECKED BEFORE removeStation!!!
 */
export const checkStationCouldBeRemoved = (stationId: string) => {
    return (_dispatch: RootDispatch, getState: () => RootState): boolean => {
        return !getStationRemovalBlockReason(getState().param.stn_list, stationId);
    };
};

export const removeStation = (stationId: string) => {
    // checkStationCouldBeRemoved BEFORE removeStation!!!
    return (dispatch: RootDispatch, getState: () => RootState) => {
        const newStnList = detachStation(getState().param.stn_list, stationId);
        delete newStnList[stationId];
        dispatch(setStationsBulk(newStnList));
    };
};

export interface RemovalJunctionPreview {
    mainPrevId: string;
    mainNextId: string;
    branchNeighbourId: string;
    /** Branch continues dashed in this direction; reconnect is the other way. */
    branchDirection: 'left' | 'right';
    isUpper: boolean;
    dashedBefore: boolean;
    dashedAfter: boolean;
}

/**
 * Preview derivation for deleting a branching station, shared so the modal
 * cannot disagree with detachStation: the reconnect target is read back
 * from the detached station list, not assumed.
 */
export const getRemovalJunctionPreview = (
    stationList: StationDict,
    branches: string[][],
    stationId: string
): RemovalJunctionPreview | undefined => {
    const station = stationList[stationId];
    if (!station || (station.parents.length === 2) === (station.children.length === 2)) return undefined;

    const junctionBranch = branches.find(b => b[0] === stationId || b.at(-1) === stationId);
    const mainBranch = branches.find(b => b[0] === 'linestart');
    const mainIndex = mainBranch?.indexOf(stationId) ?? -1;
    if (!junctionBranch || !mainBranch || mainIndex <= 0 || mainIndex >= mainBranch.length - 1) return undefined;

    const isDiverge = junctionBranch[0] === stationId;
    const branchNeighbourId = isDiverge ? junctionBranch[1] : junctionBranch.at(-2);
    if (!branchNeighbourId) return undefined;

    // Verify against the actual removal: after detach, the branch neighbour
    // must reconnect to the next (converge) or previous (diverge) main station.
    const reconnectId = isDiverge ? mainBranch[mainIndex - 1] : mainBranch[mainIndex + 1];
    const detached = detachStation(stationList, stationId);
    const neighbourAfter = detached[branchNeighbourId];
    const reconnected = isDiverge
        ? neighbourAfter.parents.includes(reconnectId)
        : neighbourAfter.children.includes(reconnectId);
    if (!reconnected) return undefined;

    return {
        mainPrevId: mainBranch[mainIndex - 1],
        mainNextId: mainBranch[mainIndex + 1],
        branchNeighbourId,
        branchDirection: isDiverge ? 'right' : 'left',
        isUpper: junctionBranch.length > 1 && stationList[junctionBranch[0]]?.children.indexOf(junctionBranch[1]) === 0,
        dashedBefore: mainIndex > 1,
        dashedAfter: mainIndex < mainBranch.length - 2,
    };
};

/**
 * Where the current station moves when it is deleted: the next station on
 * the same branch/main line, or the previous one when next is the line end.
 */
export const getCurrentStationReplacement = (branches: string[][], stationId: string): string | undefined => {
    const branch =
        branches.find(b => b[0] === 'linestart' && b.slice(1, -1).includes(stationId)) ??
        branches.find(b => b.slice(1, -1).includes(stationId));
    if (!branch) return undefined;
    const index = branch.indexOf(stationId);
    const next = branch[index + 1];
    if (next && next !== 'lineend') return next;
    const prev = branch[index - 1];
    return prev && prev !== 'linestart' ? prev : undefined;
};
