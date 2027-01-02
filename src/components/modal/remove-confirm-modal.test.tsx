import { screen } from '@testing-library/react';
import { BranchStyle, type StationDict } from '../../constants/constants';
import rootReducer from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import RemoveConfirmModal from './remove-confirm-modal';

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

describe('RemoveConfirmModal', () => {
    const initialState = rootReducer.getState();
    const renderModal = (selectedStation: string) => {
        const store = createTestStore({
            app: { ...initialState.app, selectedStation },
            param: { ...initialState.param, stn_list: mockStationList },
            helper: { ...initialState.helper, branches: getBranches(mockStationList) },
        });
        return render(<RemoveConfirmModal isOpen onClose={vi.fn()} />, { store });
    };

    it('previews the station between its neighbours', async () => {
        renderModal('stn2');
        expect(await screen.findByRole('group', { name: 'Preview' })).toBeInTheDocument();
        expect(screen.getAllByText('Station 1').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 2').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 3').length).toBeGreaterThan(0);
    });

    it('previews a branch station in its branch', async () => {
        renderModal('stn5');
        expect(await screen.findByRole('group', { name: 'Preview' })).toBeInTheDocument();
        expect(screen.getAllByText('Station 5').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 1').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 3').length).toBeGreaterThan(0);
    });
});
