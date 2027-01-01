import { getYShareMTR } from '../../methods';
import type { RootDispatch, RootState } from '../index';
import { setStationsBulk } from './action';
import { detachStation } from './topology';

/**
 * Return false when current algo can not handle this kind of station removal.
 * MUST BE CALLED AND CHECKED BEFORE removeStation!!!
 */
export const checkStationCouldBeRemoved = (stationId: string) => {
    return (_dispatch: RootDispatch, getState: () => RootState): boolean => {
        const { stn_list: stationList, current_stn_idx: currentStationIndex } = getState().param;

        if (stationId === currentStationIndex) {
            console.log('removeStation():: failed as current station cannot be deleted');
            return false;
        }

        const { parents, children } = stationList[stationId];

        if (Object.keys(stationList).length === 4) {
            console.log('removeStation():: failed as only 2 stations remaining');
            return false;
        } else if (parents.length === 2 && children.length === 2) {
            // Todo: rewrite, join two branches rather than reject?
            console.log('removeStation():: failed as branches on both sides cannot be combined');
            return false;
        }

        // reject if station is the last one on main branch
        const isNotLastMainBranchStn = Object.keys(stationList).some(
            id => ![stationId, 'linestart', 'lineend'].includes(id) && getYShareMTR(id, stationList) === 0
        );
        if (!isNotLastMainBranchStn) {
            console.log('removeStation():: failed as selected station is the only station without siblings');
            return false;
        }

        return true;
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
