import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, type StationDict } from '../../../constants/constants';
import rootReducer from '../../../redux';
import { getBranches } from '../../../redux/helper/graph-theory-util';
import { createTestStore } from '../../../setupTests';
import { render } from '../../../test-utils';
import StationSidePanelFooter from './station-side-panel-footer';

/**
 * Main:   linestart - stn1 - stn2 - stn3 - stn4 - lineend
 * Branch:             stn1 - stn5 - stn3
 */
const mockStationList = {
    linestart: { parents: [], children: ['stn1'], localisedName: { zh: 'Start', en: 'Start' } },
    stn1: {
        parents: ['linestart'],
        children: ['stn2', 'stn5'],
        branch: { right: [BranchStyle.through, 'stn5'] },
        localisedName: { zh: 'Station 1', en: 'Station 1' },
    },
    stn2: { parents: ['stn1'], children: ['stn3'], localisedName: { zh: 'Station 2', en: 'Station 2' } },
    stn3: {
        parents: ['stn2', 'stn5'],
        children: ['stn4'],
        branch: { left: [BranchStyle.through, 'stn5'] },
        localisedName: { zh: 'Station 3', en: 'Station 3' },
    },
    stn4: { parents: ['stn3'], children: ['lineend'], localisedName: { zh: 'Station 4', en: 'Station 4' } },
    stn5: { parents: ['stn1'], children: ['stn3'], localisedName: { zh: 'Station 5', en: 'Station 5' } },
    lineend: { parents: ['stn4'], children: [], localisedName: { zh: 'End', en: 'End' } },
} as unknown as StationDict;

describe('StationSidePanelFooter', () => {
    const user = userEvent.setup();
    const initialState = rootReducer.getState();
    const renderFooter = (selectedStation: string, currentStationId = 'stn4') => {
        const store = createTestStore({
            app: { ...initialState.app, selectedStation },
            param: { ...initialState.param, stn_list: mockStationList, current_stn_idx: currentStationId },
            helper: { ...initialState.helper, branches: getBranches(mockStationList) },
        });
        return render(<StationSidePanelFooter />, { store });
    };

    it('enables move and delete for a plain station', () => {
        renderFooter('stn2');
        expect(screen.getByRole('button', { name: 'Move' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
    });

    it('disables move for a branching station with a tooltip', async () => {
        renderFooter('stn1');
        const moveButton = screen.getByRole('button', { name: 'Move' });
        expect(moveButton).toBeDisabled();
        await user.hover(moveButton.parentElement as HTMLElement);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Branching stations cannot be moved');
    });

    it('disables delete for the current station with a tooltip', async () => {
        renderFooter('stn2', 'stn2');
        const deleteButton = screen.getByRole('button', { name: 'Delete' });
        expect(deleteButton).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Move' })).toBeEnabled();
        await user.hover(deleteButton.parentElement as HTMLElement);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('The current station cannot be deleted');
    });
});
