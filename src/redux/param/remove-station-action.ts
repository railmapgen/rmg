import type { StationDict } from '../../constants/constants';
import { getYShareMTR } from '../../methods';
import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';
import { detachStation } from './topology';

export type StationRemovalBlockReason = 'currentStation' | 'onlyTwoStations' | 'branchesBothSides' | 'lastMainStation';

/**
 * Why a station cannot be removed, or undefined when it can.
 * Cheap enough to evaluate on selection for disabling the delete button.
 */
export const getStationRemovalBlockReason = (
    stationList: StationDict,
    currentStationId: string,
    stationId: string
): StationRemovalBlockReason | undefined => {
    if (!stationList[stationId]) return 'onlyTwoStations';
    if (stationId === currentStationId) return 'currentStation';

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
        const { stn_list: stationList, current_stn_idx: currentStationIndex } = getState().param;
        return !getStationRemovalBlockReason(stationList, currentStationIndex, stationId);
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
