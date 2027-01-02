import { fireEvent, screen } from '@testing-library/react';
import { BranchStyle, type StationDict } from '../../constants/constants';
import rootReducer from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import RemoveConfirmModal from './remove-confirm-modal';

const realStore = rootReducer.getState();
const mockCallbacks = {
    onClose: vi.fn(),
};

describe('RemoveConfirmModal', () => {
    it('Can display error message if station is not removable', async () => {
        /**
         * stn1 - stn2
         *  ^
         */
        const mockStationList = {
            linestart: {
                parents: [],
                children: ['stn1'],
                branch: { left: [], right: [] },
            },
            stn1: {
                parents: ['linestart'],
                children: ['stn2'],
                branch: { left: [], right: [] },
            },
            stn2: {
                parents: ['stn1'],
                children: ['lineend'],
                branch: { left: [], right: [] },
            },
            lineend: {
                parents: ['stn2'],
                children: [],
                branch: { left: [], right: [] },
            },
        } as any as StationDict;
        const mockStore = createTestStore({
            app: {
                ...realStore.app,
                selectedStation: 'stn1',
            },
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
        });
        const prevState = mockStore.getState().param;

        render(<RemoveConfirmModal isOpen={true} {...mockCallbacks} />, { store: mockStore });

        // click confirm button
        fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

        // redux state not modified
        expect(mockStore.getState().param).toEqual(prevState);

        // display error message
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('Unable to remove this station.');
    });

    it('Can remove station and clear states as expected', async () => {
        /**
         * stn1 - stn2 - stn3
         *         ^
         */
        const mockStationList = {
            linestart: {
                parents: [],
                children: ['stn1'],
                branch: { left: [], right: [] },
            },
            stn1: {
                parents: ['linestart'],
                children: ['stn2'],
                branch: { left: [], right: [] },
            },
            stn2: {
                parents: ['stn1'],
                children: ['stn3'],
                branch: { left: [], right: [] },
            },
            stn3: {
                parents: ['stn2'],
                children: ['lineend'],
                branch: { left: [], right: [] },
            },
            lineend: {
                parents: ['stn3'],
                children: [],
                branch: { left: [], right: [] },
            },
        } as any as StationDict;
        const mockStore = createTestStore({
            app: {
                ...realStore.app,
                selectedStation: 'stn2',
            },
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
        });

        render(<RemoveConfirmModal isOpen={true} {...mockCallbacks} />, { store: mockStore });

        // click confirm button
        fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

        // assertions
        expect(mockStore.getState().param.stn_list).not.toHaveProperty('stn2'); // removal of station
        expect(mockStore.getState().app.selectedStation).toBe('linestart'); // reset station selection
    });
});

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

describe('RemoveConfirmModal preview', () => {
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

    it('previews a branching station junction with its branch neighbour', async () => {
        renderModal('stn3');
        expect(await screen.findByRole('group', { name: 'Preview' })).toBeInTheDocument();
        // Main neighbours, the station itself, and branch neighbour stn5.
        expect(screen.getAllByText('Station 2').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 3').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 4').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 5').length).toBeGreaterThan(0);
    });

    it('previews a branch station in its branch', async () => {
        renderModal('stn5');
        expect(await screen.findByRole('group', { name: 'Preview' })).toBeInTheDocument();
        expect(screen.getAllByText('Station 5').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 1').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Station 3').length).toBeGreaterThan(0);
    });
});
