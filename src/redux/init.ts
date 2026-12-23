import rmgRuntime from '@railmapgen/rmg-runtime';
import type { AnyAction, ListenerEffect } from '@reduxjs/toolkit';
import { LocalStorageKey } from '../constants/constants';
import { setCanvasScale, setCanvasToShow, updateParamModifiedTime } from './app/app-slice';
import { type RootDispatch, type RootState, type RootStore, startRootListening } from './index';

export const initCanvasScale = (store: RootStore) => {
    try {
        const canvasScaleValue = rmgRuntime.storage.get(LocalStorageKey.CANVAS_SCALE);
        const canvasScale = Number(canvasScaleValue);
        if (canvasScale >= 0.1) {
            store.dispatch(setCanvasScale(canvasScale));
        }
    } catch (err) {
        console.warn('Error in reading canvas scale. Initiating as 1...', err);
        store.dispatch(setCanvasScale(1));
    }
};

export const initCanvasToShow = (store: RootStore) => {
    try {
        const canvasToShowValue = rmgRuntime.storage.get(LocalStorageKey.CANVAS_TO_SHOW);
        if (canvasToShowValue !== null) {
            const canvasToShow = JSON.parse(canvasToShowValue);
            if (Array.isArray(canvasToShow)) {
                store.dispatch(setCanvasToShow(canvasToShow));
                return;
            }
        }
    } catch (err) {
        console.warn('Error in reading canvas to show. Initiating as all...', err);
    }
};

export const initStore = (store: RootStore) => {
    initCanvasScale(store);
    initCanvasToShow(store);

    // listen to canvas scale change
    startRootListening({
        predicate: (_action, currentState, previousState) => {
            return currentState.app.canvasScale.toString() !== previousState.app.canvasScale.toString();
        },
        effect: (_action, listenerApi) => {
            rmgRuntime.storage.set(LocalStorageKey.CANVAS_SCALE, listenerApi.getState().app.canvasScale.toString());
        },
    });

    // listen to canvas to show change
    startRootListening({
        predicate: (_action, currentState, previousState) => {
            return currentState.app.canvasToShow.toString() !== previousState.app.canvasToShow.toString();
        },
        effect: (_action, listenerApi) => {
            rmgRuntime.storage.set(
                LocalStorageKey.CANVAS_TO_SHOW,
                JSON.stringify(listenerApi.getState().app.canvasToShow)
            );
        },
    });

    // listen to current param change - update lastModifiedTime in paramRegistry and update param in localStorage
    startRootListening({
        predicate: (_action, currentState, previousState) => {
            return JSON.stringify(currentState.param) !== JSON.stringify(previousState.param);
        },
        effect: paramUpdateTrigger,
    });
};

export const paramUpdateTrigger: ListenerEffect<AnyAction, RootState, RootDispatch> = (_action, listenerApi) => {
    const { id, ...others } = listenerApi.getState().app.paramConfig ?? {};
    if (id) {
        // write param to localStorage
        const prevParamStr = rmgRuntime.storage.get(LocalStorageKey.PARAM_BY_ID + id);
        const nextParamStr = JSON.stringify(listenerApi.getState().param);

        // update lostModified in paramConfig only if param localStorage value is actually updated
        if (prevParamStr !== nextParamStr) {
            console.log(`ListenerMiddleware:: Writing param and paramConfig to localStorage, ID=${id}`);

            rmgRuntime.storage.set(LocalStorageKey.PARAM_BY_ID + id, nextParamStr);

            const now = Date.now();
            listenerApi.dispatch(updateParamModifiedTime(now));
            rmgRuntime.storage.set(
                LocalStorageKey.PARAM_CONFIG_BY_ID + id,
                JSON.stringify({
                    ...others,
                    lastModified: now,
                })
            );
        } else {
            console.log(`ListenerMiddleware:: Do not write to localStorage as no changes in param, ID=${id}`);
        }
    }
};
