import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import rootReducer from '../../../redux';
import { updateHelper } from '../../../redux/helper/helper-slice';
import { initStationInfo } from '../../../redux/param/util';
import { createTestStore, mockSimpleStationList } from '../../../setupTests';
import { render } from '../../../test-utils';
import BranchSidePanel from './branch-side-panel';

describe('BranchSidePanel', () => {
    it('shows available branches without opening a dropdown', async () => {
        const user = userEvent.setup();
        const initialState = rootReducer.getState();
        const stationList = Object.fromEntries(
            Object.entries(mockSimpleStationList).map(([id, station]) => [
                id,
                {
                    ...initStationInfo(id),
                    ...station,
                    localisedName: station.localisedName ?? { zh: id, en: id },
                },
            ])
        );
        const store = createTestStore({
            app: initialState.app,
            param: { ...initialState.param, stn_list: stationList },
        });
        store.dispatch(updateHelper(stationList));

        render(<BranchSidePanel />, { store });

        expect(screen.getByRole('button', { name: 'Main line' })).toBeInTheDocument();
        const branchButton = screen.getByRole('button', { name: 'Branch 1' });
        expect(branchButton).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByRole('button', { name: 'New branch' })).toBeVisible();

        await user.click(branchButton);

        expect(screen.getByRole('button', { name: 'Branch 1' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('can flip branch position at both ends', async () => {
        const user = userEvent.setup();
        const initialState = rootReducer.getState();
        const stationList = Object.fromEntries(
            Object.entries(mockSimpleStationList).map(([id, station]) => [
                id,
                {
                    ...initStationInfo(id),
                    ...station,
                    localisedName: station.localisedName ?? { zh: id, en: id },
                },
            ])
        );
        const store = createTestStore({
            app: { ...initialState.app, selectedBranch: 1 },
            param: { ...initialState.param, stn_list: stationList },
        });
        store.dispatch(updateHelper(stationList));

        render(<BranchSidePanel />, { store });

        // Branch starts lower (stn3 is second child of stn1).
        expect(screen.getByRole('radio', { name: 'Lower' })).toBeChecked();
        await user.click(screen.getByText('Upper'));

        const next = store.getState().param.stn_list;
        expect(next.stn1.children).toEqual(['stn3', 'stn2']);
        expect(next.lineend.parents).toEqual(['stn4', 'stn2']);
    });
});
