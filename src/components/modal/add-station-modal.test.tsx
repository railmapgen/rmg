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
            expect(screen.queryByRole('radiogroup', { name: 'Preposition' })).not.toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'Between' })).toBeInTheDocument();

            expect(within(whereSelect).getAllByRole('option')).toHaveLength(2);
            expect(within(whereSelect).getByRole('option', { name: 'Main line' }));
            expect(within(whereSelect).getByRole('option', { name: 'Branch 1' }));
        });

        it('Can render range dropdown for main line as expected', () => {
            setup();

            const rangeSelect = screen.getByRole('combobox', { name: 'Between' });

            // 5 edges in main line (incl. line start/end) + please select
            expect(within(rangeSelect).getAllByRole('option')).toHaveLength(6);
            expect(within(rangeSelect).getByRole('option', { name: 'Start - 車站1/Station 1' })).toBeInTheDocument();
            expect(
                within(rangeSelect).getByRole('option', { name: '車站2/Station 2 - 車站3/Station 3' })
            ).toBeInTheDocument();
            expect(within(rangeSelect).getByRole('option', { name: '車站4/Station 4 - End' })).toBeInTheDocument();
            expect(within(rangeSelect).queryByRole('option', { name: /車站5\/Station 5/ })).not.toBeInTheDocument();
        });

        it('Submit button is disabled by default (without selection)', async () => {
            setup();

            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');

            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
        });

        it('Can reset range selection when where is changed', async () => {
            setup();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');
            expect(screen.queryByDisplayValue(/Please select/)).toBeNull();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Target location' }), 'Branch 1');
            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
        });

        it('Resets a stale range when the selected branch changes', async () => {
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

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'linestart|stn1');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();

            act(() => store.dispatch(setSelectedBranch(1)));

            expect(screen.getByRole('combobox', { name: 'Target location' })).toHaveValue('1');
            expect(screen.getByDisplayValue(/Please select/)).not.toBeNull();
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
        });

        it('Disables submission when a range endpoint is removed from the selected branch', async () => {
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

            const rangeSelect = screen.getByRole('combobox', { name: 'Between' });
            await user.selectOptions(rangeSelect, 'stn2|stn3');
            expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();

            act(() => store.dispatch(removeStation('stn3')));

            await waitFor(() => {
                expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
            });
        });

        it('Can add station in existing branch as expected', async () => {
            setup();
            const prevStations = Object.keys(mockStore.getState().param.stn_list);

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');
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

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');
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

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');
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

        it('Shows a preview placeholder, then existing neighbours and new stations', async () => {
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

            const preview = screen.getByRole('group', { name: 'Preview' });
            expect(within(preview).getByText(/Select a range to preview/)).toBeInTheDocument();

            const countInput = screen.getByLabelText('Number of stations');
            await user.clear(countInput);
            await user.type(countInput, '3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');

            // context (stn1, stn4), edge endpoints (stn2, stn3) and 3 new stations;
            // existing names are shown on two lines, Chinese then English
            for (const label of [
                '車站1',
                'Station 1',
                '車站2',
                'Station 2',
                '車站3',
                'Station 3',
                '車站4',
                'Station 4',
            ]) {
                expect(within(preview).getByText(label)).toBeInTheDocument();
            }
            expect(within(preview).getAllByText('New')).toHaveLength(3);
            expect(within(preview).queryByText(/×/)).not.toBeInTheDocument();
        });

        it('Collapses large counts in the preview to a badge', async () => {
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

            const countInput = screen.getByLabelText('Number of stations');
            await user.clear(countInput);
            await user.type(countInput, '10');
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), 'stn2|stn3');

            const preview = screen.getByRole('group', { name: 'Preview' });
            expect(within(preview).getAllByText('New')).toHaveLength(3);
            expect(within(preview).getByText('×10')).toBeInTheDocument();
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
            expect(screen.queryByRole('radiogroup', { name: 'Preposition' })).not.toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'Between' })).toBeInTheDocument();

            expect(within(whereSelect).getAllByRole('option')).toHaveLength(2);
            expect(within(whereSelect).getByRole('option', { name: 'Main line' })).toBeInTheDocument();
            expect(within(whereSelect).queryByRole('option', { name: 'Branch 1' })).not.toBeInTheDocument();
            expect(within(whereSelect).getByRole('option', { name: 'External line 1' })).toBeInTheDocument();
        });
    });
});
