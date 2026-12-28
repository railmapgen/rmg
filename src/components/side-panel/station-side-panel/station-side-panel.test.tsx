import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { StationTransfer } from '../../../constants/constants';
import rootReducer from '../../../redux';
import { updateHelper } from '../../../redux/helper/helper-slice';
import { createTestStore } from '../../../setupTests';
import { render } from '../../../test-utils';
import StationSidePanel from './station-side-panel';

describe('StationSidePanel', () => {
    it('keeps station search visible while filtering and selecting a station', async () => {
        const user = userEvent.setup();
        const initialState = rootReducer.getState();
        const helperStore = createTestStore({ param: initialState.param });
        helperStore.dispatch(updateHelper(initialState.param.stn_list));
        const mainLine = helperStore.getState().helper.branches[0];
        if (!mainLine) throw new Error('Expected the initial map to contain a main line');
        const stationId = mainLine.find(id => !['linestart', 'lineend'].includes(id));
        if (!stationId) throw new Error('Expected the initial main line to contain a station');

        const station = initialState.param.stn_list[stationId];
        const transfer: StationTransfer = {
            ...station.transfer,
            groups: [{ lines: [{ name: ['Interchange line', 'Interchange line'] }] }],
        };
        const stationWithInterchange = {
            ...station,
            transfer,
        };
        const stationList = { ...initialState.param.stn_list, [stationId]: stationWithInterchange };
        const otherStationId = mainLine.find(id => !['linestart', 'lineend'].includes(id) && id !== stationId);
        const store = createTestStore({
            app: { ...initialState.app, selectedStation: 'linestart' },
            param: { ...initialState.param, stn_list: stationList },
        });
        store.dispatch(updateHelper(stationList));
        render(<StationSidePanel />, { store });

        const search = screen.getByRole('textbox', { name: 'Search stations' });
        const stationName = station.localisedName.en ?? station.localisedName.zh ?? stationId;
        await user.type(search, stationName.toLocaleLowerCase());

        const stationRowName = new RegExp(`${stationName}.*Interchange`);
        const stationButton = screen.getByRole('button', { name: stationRowName });
        expect(stationButton).toBeInTheDocument();
        expect(stationButton).toHaveAttribute('aria-pressed', 'false');
        expect(stationButton).toBeVisible();
        if (otherStationId) {
            const otherStation = initialState.param.stn_list[otherStationId];
            const otherLabel = `${otherStation.localisedName.zh}/${otherStation.localisedName.en}`;
            expect(screen.queryByRole('button', { name: otherLabel })).toBeNull();
        }

        await user.click(stationButton);

        expect(store.getState().app.selectedStation).toBe(stationId);
        expect(store.getState().app.selectedBranch).toBe(0);
        expect(screen.getByRole('textbox', { name: 'Search stations' })).toBeVisible();
        expect(screen.getByRole('textbox', { name: 'Search stations' })).toHaveValue(stationName.toLocaleLowerCase());
        expect(screen.getByRole('button', { name: stationRowName, pressed: true })).toBeVisible();

        const stationBrowser = screen.getByRole('button', {
            name: /Interchange/,
            expanded: true,
        });
        expect(stationBrowser).not.toHaveAccessibleName(new RegExp(station.num));
        await user.click(stationBrowser);
        expect(screen.queryByRole('textbox', { name: 'Search stations' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Interchange/, expanded: false })).toBeVisible();

        await user.click(screen.getByRole('button', { name: /Interchange/, expanded: false }));
        expect(await screen.findByRole('textbox', { name: 'Search stations' })).toBeVisible();
    });
});
