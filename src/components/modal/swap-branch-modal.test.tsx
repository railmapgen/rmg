import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, type StationDict } from '../../constants/constants';
import rootReducer from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import SwapBranchModal from './swap-branch-modal';

/**
 * stn1 - stn2 - stn4
 *       \     /
 *        stn3
 */
const mockStationList = {
    linestart: { parents: [], children: ['stn1'], localisedName: { zh: 'Start', en: 'Start' } },
    stn1: {
        parents: ['linestart'],
        children: ['stn2', 'stn3'],
        branch: { right: [BranchStyle.through, 'stn3'] },
        localisedName: { zh: 'Station 1', en: 'Station 1' },
    },
    stn2: { parents: ['stn1'], children: ['stn4'], localisedName: { zh: 'Station 2', en: 'Station 2' } },
    stn3: { parents: ['stn1'], children: ['stn4'], localisedName: { zh: 'Station 3', en: 'Station 3' } },
    stn4: {
        parents: ['stn2', 'stn3'],
        children: ['lineend'],
        branch: { left: [BranchStyle.through, 'stn3'] },
        localisedName: { zh: 'Station 4', en: 'Station 4' },
    },
    lineend: { parents: ['stn4'], children: [], localisedName: { zh: 'End', en: 'End' } },
} as unknown as StationDict;

describe('SwapBranchModal', () => {
    const user = userEvent.setup();
    const initialState = rootReducer.getState();
    const createStore = () =>
        createTestStore({
            app: { ...initialState.app, selectedBranch: 1 },
            param: { ...initialState.param, stn_list: mockStationList },
            helper: { ...initialState.helper, branches: getBranches(mockStationList) },
        });

    it('shows before and after previews and swaps on confirm', async () => {
        const store = createStore();
        const onClose = vi.fn();
        render(<SwapBranchModal isOpen onClose={onClose} />, { store });

        const previews = await screen.findAllByRole('group', { name: 'Preview' });
        expect(previews).toHaveLength(2);
        expect(screen.getByText('Before')).toBeInTheDocument();
        expect(screen.getByText('After')).toBeInTheDocument();
        // Both diagrams show the main and branch stations between the ends.
        for (const preview of previews) {
            expect(within(preview).getAllByText('Station 2')).not.toHaveLength(0);
            expect(within(preview).getAllByText('Station 3')).not.toHaveLength(0);
        }

        await user.click(screen.getByRole('button', { name: 'Confirm' }));

        const stnList = store.getState().param.stn_list;
        expect(stnList.stn1.children).toEqual(['stn3', 'stn2']);
        expect(stnList.stn1.branch?.right?.[1]).toBe('stn2');
        expect(stnList.stn4.parents).toEqual(['stn3', 'stn2']);
        expect(onClose).toHaveBeenCalled();
    });

    it('leaves topology unchanged on cancel', async () => {
        const store = createStore();
        const onClose = vi.fn();
        render(<SwapBranchModal isOpen onClose={onClose} />, { store });

        await user.click(await screen.findByRole('button', { name: 'Cancel' }));

        expect(store.getState().param.stn_list.stn1.children).toEqual(['stn2', 'stn3']);
        expect(onClose).toHaveBeenCalled();
    });
});
