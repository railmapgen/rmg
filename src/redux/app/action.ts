import type { RMGParam } from '../../constants/constants';
import { getParam } from '../../util/param-manager-utils';
import { updateParam, updateThemes } from '../../util/param-updater-utils';
import type { RootDispatch } from '../index';
import { setFullParam } from '../param/action';
import { setParamConfig, setSelectedBranch, setSelectedColine, setSelectedStation } from './app-slice';

export const readParam = (paramId: string) => {
    return async (dispatch: RootDispatch): Promise<boolean> => {
        try {
            const { config, param } = getParam(paramId);
            if (!param) {
                return false;
            }

            const nextParamConfig = { id: paramId, ...(config ?? {}) };
            // A different param invalidates the previous selection: station
            // and branch/coline indexes may not exist or may point elsewhere.
            dispatch(setSelectedStation('linestart'));
            dispatch(setSelectedBranch(0));
            dispatch(setSelectedColine(undefined));
            const nextParam = updateParam(param) as RMGParam;
            try {
                const updatedParam = await updateThemes(nextParam);
                dispatch(setParamConfig(nextParamConfig));
                dispatch(setFullParam(updatedParam));
            } catch (e) {
                console.warn('Unable to update themes', e);
                dispatch(setParamConfig(nextParamConfig));
                dispatch(setFullParam(nextParam));
            }
            return true;
        } catch (err) {
            console.warn('Failed to parse param.', err);
            return false;
        }
    };
};
