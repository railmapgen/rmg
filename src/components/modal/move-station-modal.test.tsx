import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, type StationDict } from '../../constants/constants';
import rootReducer from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { moveStationToBranch } from '../../redux/param/move-station-action';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import MoveStationModal from './move-station-modal';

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
        parents: ['stn2', 'stn6'],
        children: ['stn4'],
        branch: { left: [BranchStyle.through, 'stn5'] },
        localisedName: { zh: 'Station 3', en: 'Station 3' },
    },
    stn4: { parents: ['stn3'], children: ['lineend'], localisedName: { zh: 'Station 4', en: 'Station 4' } },
    stn5: { parents: ['stn1'], children: ['stn6'], localisedName: { zh: 'Station 5', en: 'Station 5' } },
    stn6: { parents: ['stn5'], children: ['stn3'], localisedName: { zh: 'Station 6', en: 'Station 6' } },
    lineend: { parents: ['stn4'], children: [], localisedName: { zh: 'End', en: 'End' } },
} as unknown as StationDict;

describe('MoveStationModal', () => {
    const user = userEvent.setup();
    const initialState = rootReducer.getState();
    const createStore = (selectedStation: string, selectedBranch = 0) =>
        createTestStore({
            app: { ...initialState.app, selectedBranch, selectedStation },
            param: { ...initialState.param, stn_list: mockStationList },
            helper: { ...initialState.helper, branches: getBranches(mockStationList) },
        });

    it('moves a station to the selected gap and previews the target', async () => {
        const store = createStore('stn2');
        const onClose = vi.fn();
        render(<MoveStationModal isOpen onClose={onClose} />, { store });

        const select = screen.getByLabelText('Between');
        // Gaps touching Station 2 itself are not offered.
        expect(within(select).queryByRole('option', { name: /Station 1 - Station 2/ })).not.toBeInTheDocument();
        expect(within(select).queryByRole('option', { name: /Station 2 - Station 3/ })).not.toBeInTheDocument();

        await user.selectOptions(select, 'stn4|lineend');
        const preview = await screen.findByRole('group', { name: 'Preview' });
        expect(within(preview).getAllByText('Station 2')).not.toHaveLength(0);
        expect(within(preview).getAllByText('Station 4')).not.toHaveLength(0);

        await user.click(screen.getByRole('button', { name: 'Confirm' }));
        const stationList = store.getState().param.stn_list;
        expect(stationList.stn1.children).toEqual(['stn3', 'stn5']);
        expect(stationList.stn3.parents).toEqual(['stn1', 'stn6']);
        expect(stationList.stn2.parents).toEqual(['stn4']);
        expect(stationList.stn2.children).toEqual(['lineend']);
        expect(stationList.lineend.parents).toEqual(['stn2']);
        expect(onClose).toHaveBeenCalled();
    });

    it('moves the first branch station and updates the branch handle', async () => {
        const store = createStore('stn5', 1);
        render(<MoveStationModal isOpen onClose={vi.fn()} />, { store });

        // Branch is stn1 - stn5 - stn6 - stn3; move Station 5 after Station 6.
        await user.selectOptions(screen.getByLabelText('Between'), 'stn6|stn3');
        await user.click(screen.getByRole('button', { name: 'Confirm' }));
        const stationList = store.getState().param.stn_list;
        expect(stationList.stn1.children).toEqual(['stn2', 'stn6']);
        expect(stationList.stn1.branch?.right).toEqual([BranchStyle.through, 'stn6']);
        expect(stationList.stn5.parents).toEqual(['stn6']);
        expect(stationList.stn5.children).toEqual(['stn3']);
        expect(stationList.stn3.branch?.left).toEqual([BranchStyle.through, 'stn5']);
    });

    it('moves a station to a different branch', async () => {
        const store = createStore('stn2');
        render(<MoveStationModal isOpen onClose={vi.fn()} />, { store });

        await user.selectOptions(screen.getByLabelText('Target location'), '1');
        await user.selectOptions(screen.getByLabelText('Between'), 'stn5|stn6');
        await user.click(screen.getByRole('button', { name: 'Confirm' }));

        const stationList = store.getState().param.stn_list;
        expect(stationList.stn1.children).toEqual(['stn3', 'stn5']);
        expect(stationList.stn2.parents).toEqual(['stn5']);
        expect(stationList.stn2.children).toEqual(['stn6']);
        expect(stationList.stn6.parents).toEqual(['stn2']);
    });

    it('removes the branch when its only station moves away', () => {
        const singleBranchList = {
            ...mockStationList,
            stn3: {
                ...mockStationList.stn3,
                parents: ['stn2', 'stn5'],
                branch: { left: [BranchStyle.through, 'stn5'] },
            },
            stn5: { ...mockStationList.stn5, children: ['stn3'] },
        } as unknown as StationDict;
        delete (singleBranchList as Record<string, unknown>).stn6;
        const store = createTestStore({
            app: { ...initialState.app, selectedBranch: 1, selectedStation: 'stn5' },
            param: { ...initialState.param, stn_list: singleBranchList },
            helper: { ...initialState.helper, branches: getBranches(singleBranchList) },
        });

        expect(store.dispatch(moveStationToBranch('stn5', 0, 'stn3', 'stn4'))).toBe(true);
        const stationList = store.getState().param.stn_list;
        expect(stationList.stn1.children).toEqual(['stn2']);
        expect(stationList.stn1.branch?.right).toBeUndefined();
        expect(stationList.stn3.parents).toEqual(['stn2']);
        expect(stationList.stn3.branch?.left).toBeUndefined();
        expect(stationList.stn5.parents).toEqual(['stn3']);
        expect(stationList.stn5.children).toEqual(['stn4']);
    });
});
