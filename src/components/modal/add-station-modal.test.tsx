import { act, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, RmgStyle, SidePanelMode, type StationDict } from '../../constants/constants';
import rootReducer from '../../redux';
import { setSelectedBranch } from '../../redux/app/app-slice';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { removeStation } from '../../redux/param/remove-station-action';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import AddStationModal from './add-station-modal';

const mockStationList = {
    linestart: {
        localisedName: { en: 'LEFT END' },
        parents: [],
        children: ['stn1', 'stn5'],
        branch: { left: [], right: [BranchStyle.through, 'stn5'] },
    },
    stn1: {
        localisedName: { zh: '車站1', en: 'Station 1' },
        parents: ['linestart'],
        children: ['stn2'],
        branch: { left: [], right: [] },
    },
    stn2: {
        localisedName: { zh: '車站2', en: 'Station 2' },
        parents: ['stn1', 'stn5'],
        children: ['stn3'],
        branch: { left: [BranchStyle.through, 'stn5'], right: [] },
    },
    stn3: {
        localisedName: { zh: '車站3', en: 'Station 3' },
        parents: ['stn2'],
        children: ['stn4'],
        branch: { left: [], right: [] },
    },
    stn4: {
        localisedName: { zh: '車站4', en: 'Station 4' },
        parents: ['stn3'],
        children: ['lineend'],
        branch: { left: [], right: [] },
    },
    stn5: {
        localisedName: { zh: '車站5', en: 'Station 5' },
        parents: ['linestart'],
        children: ['stn2'],
        branch: { left: [], right: [] },
    },
    lineend: {
        localisedName: { en: 'RIGHT END' },
        parents: ['stn4'],
        children: [],
        branch: { left: [], right: [] },
    },
} as any as StationDict;

const branches = getBranches(mockStationList);

const realStore = rootReducer.getState();

describe('AddStationModal', () => {
    const user = userEvent.setup();

    /**
     * stn1 - stn2 - stn3 - stn4
     *        /
     *   stn5
     */

    describe('AddStationModal - General', () => {
        const mockStore = createTestStore({
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
            helper: {
                ...realStore.helper,
                branches,
            },
        });
        const setup = () => render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        it('Can render where dropdown as expected', () => {
            setup();

            const whereSelect = screen.getByRole('combobox', { name: 'Target location' });
            expect(whereSelect).toBeInTheDocument();
            expect(screen.getByRole('radiogroup', { name: 'Preposition' })).toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'Pivot station' })).toBeInTheDocument();

            expect(within(whereSelect).getAllByRole('option')).toHaveLength(2);
            expect(within(whereSelect).getByRole('option', { name: 'Main line' }));
            expect(within(whereSelect).getByRole('option', { name: 'Branch 1' }));
        });

        it('Can render from and to dropdowns for main line as expected', () => {
            setup();

            const pivotSelect = screen.getByRole('combobox', { name: 'Pivot station' });

            // 4 stations in main line + please select
            expect(within(pivotSelect).getAllByRole('option')).toHaveLength(5);
            expect(within(pivotSelect).queryByRole('option', { name: '車站5/Station 5' })).not.toBeInTheDocument();
        });

        it('Submit button is disabled by default (without selection)', async () => {
            setup();

            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站3/Station 3');

            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
        });

        it('Can reset pivot selection when where is changed', async () => {
            setup();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站3/Station 3');
            expect(screen.queryByDisplayValue(/Please select/)).toBeNull();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Target location' }), 'Branch 1');
            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
        });

        it('Resets a stale pivot when the selected branch changes', async () => {
            const store = createTestStore({
                param: {
                    ...realStore.param,
                    stn_list: mockStationList,
                },
                helper: {
                    ...realStore.helper,
                    branches,
                },
            });
            render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store });

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站1/Station 1');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();

            act(() => store.dispatch(setSelectedBranch(1)));

            expect(screen.getByRole('combobox', { name: 'Target location' })).toHaveValue('1');
            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
        });

        it('Disables submission when the pivot is removed from the selected branch', async () => {
            const store = createTestStore({
                param: {
                    ...realStore.param,
                    stn_list: mockStationList,
                },
                helper: {
                    ...realStore.helper,
                    branches,
                },
            });
            render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store });

            const pivotSelect = screen.getByRole('combobox', { name: 'Pivot station' });
            await user.selectOptions(pivotSelect, '車站3/Station 3');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();

            act(() => store.dispatch(removeStation('stn3')));

            await waitFor(() => {
                expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
            });
        });

        it('Can add station in existing branch as expected', async () => {
            setup();
            const prevStations = Object.keys(mockStore.getState().param.stn_list);

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站3/Station 3');
            await user.click(screen.getByRole('button', { name: 'Confirm' }));

            const addedStations = Object.keys(mockStore.getState().param.stn_list).filter(
                id => !prevStations.includes(id)
            );
            expect(addedStations).toHaveLength(1);

            // open side panel
            expect(mockStore.getState().app.selectedStation).toBe(addedStations[0]);
            expect(mockStore.getState().app.sidePanelMode).toBe(SidePanelMode.STATION);
        });

        it('Can add multiple stations at once and selects the first new station in line order', async () => {
            const store = createTestStore({
                param: {
                    ...realStore.param,
                    stn_list: mockStationList,
                },
                helper: {
                    ...realStore.helper,
                    branches,
                },
            });
            render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store });
            const prevStations = Object.keys(store.getState().param.stn_list);

            const countInput = screen.getByLabelText('Number of stations');
            expect(countInput).toHaveValue('1');
            await user.clear(countInput);
            await user.type(countInput, '3');

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站3/Station 3');
            await user.click(screen.getByRole('button', { name: 'Confirm' }));

            const newStationList = store.getState().param.stn_list;
            const addedStations = Object.keys(newStationList).filter(id => !prevStations.includes(id));
            expect(addedStations).toHaveLength(3);

            // the three new stations sit contiguously before stn3, in line order
            const mainLine = getBranches(newStationList)[0];
            const pivotIndex = mainLine.indexOf('stn3');
            expect(mainLine.slice(pivotIndex - 3, pivotIndex)).toEqual(expect.arrayContaining(addedStations));
            expect(new Set(mainLine.slice(pivotIndex - 3, pivotIndex))).toEqual(new Set(addedStations));

            // first new station in line order is selected
            expect(store.getState().app.selectedStation).toBe(mainLine[pivotIndex - 3]);
            expect(store.getState().app.sidePanelMode).toBe(SidePanelMode.STATION);
        });

        it('Disables submission for an empty or out-of-range station count', async () => {
            const store = createTestStore({
                param: {
                    ...realStore.param,
                    stn_list: mockStationList,
                },
                helper: {
                    ...realStore.helper,
                    branches,
                },
            });
            render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store });

            await user.selectOptions(screen.getByRole('combobox', { name: 'Pivot station' }), '車站3/Station 3');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();

            const countInput = screen.getByLabelText('Number of stations');
            await user.clear(countInput);
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();

            await user.type(countInput, '51');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();

            await user.clear(countInput);
            await user.type(countInput, '2');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
        });
    });

    describe('AddStationModal - SHMetro', () => {
        const mockStore = createTestStore({
            param: {
                ...realStore.param,
                style: RmgStyle.SHMetro,
                stn_list: mockStationList,
            },
            helper: {
                ...realStore.helper,
                branches,
            },
        });
        const setup = () => render(<AddStationModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        it('Can render where dropdown for SHMetro style as expected', () => {
            setup();

            const whereSelect = screen.getByRole('combobox', { name: 'Target location' });
            expect(whereSelect).toBeInTheDocument();
            expect(screen.getByRole('radiogroup', { name: 'Preposition' })).toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'Pivot station' })).toBeInTheDocument();

            expect(within(whereSelect).getAllByRole('option')).toHaveLength(2);
            expect(within(whereSelect).getByRole('option', { name: 'Main line' })).toBeInTheDocument();
            expect(within(whereSelect).queryByRole('option', { name: 'Branch 1' })).not.toBeInTheDocument();
            expect(within(whereSelect).getByRole('option', { name: 'External line 1' })).toBeInTheDocument();
        });
    });
});
