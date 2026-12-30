import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, RmgStyle, type StationDict } from '../../constants/constants';
import rootReducer, { type RootStore } from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import NewBranchModal from './new-branch-modal';

const mockStationList = {
    linestart: {
        localisedName: { en: 'LEFT END' },
        parents: [],
        children: ['stn1', 'stn5'],
        branch: { right: [BranchStyle.through, 'stn5'] },
    },
    stn1: {
        localisedName: { zh: '車站1', en: 'Station 1' },
        parents: ['linestart'],
        children: ['stn2'],
    },
    stn2: {
        localisedName: { zh: '車站2', en: 'Station 2' },
        parents: ['stn1', 'stn5'],
        children: ['stn3'],
        branch: { left: [BranchStyle.through, 'stn5'] },
    },
    stn3: {
        localisedName: { zh: '車站3', en: 'Station 3' },
        parents: ['stn2'],
        children: ['stn4'],
    },
    stn4: {
        localisedName: { zh: '車站4', en: 'Station 4' },
        parents: ['stn3'],
        children: ['lineend'],
    },
    stn5: {
        localisedName: { zh: '車站5', en: 'Station 5' },
        parents: ['linestart'],
        children: ['stn2'],
    },
    lineend: {
        localisedName: { en: 'RIGHT END' },
        parents: ['stn4'],
        children: [],
    },
} as any as StationDict;

const branches = getBranches(mockStationList);

const realStore = rootReducer.getState();

describe('NewBranchModal', () => {
    const user = userEvent.setup();

    /**
     * stn1 - stn2 - stn3 - stn4
     *        /
     *   stn5
     */

    describe('NewBranchModal - General', () => {
        let mockStore: RootStore;
        const setup = () => render(<NewBranchModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        beforeEach(() => {
            mockStore = createTestStore({
                param: {
                    ...realStore.param,
                    stn_list: mockStationList,
                },
                helper: {
                    ...realStore.helper,
                    branches,
                },
            });
        });

        it('Can render where dropdown as expected', () => {
            setup();

            const whereSelect = screen.getByRole('combobox', { name: 'Target location' });
            expect(whereSelect).toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'Between' })).toBeInTheDocument();
            expect(screen.getByRole('combobox', { name: 'and' })).toBeInTheDocument();
            expect(screen.getByRole('radiogroup', { name: 'Position' })).toBeInTheDocument();

            expect(within(whereSelect).getAllByRole('option')).toHaveLength(2);
            expect(within(whereSelect).getByRole('option', { name: 'Create a new branch' })).toBeEnabled();
            expect(within(whereSelect).getByRole('option', { name: 'Create an external line' })).toBeDisabled();
        });

        it('Can display error if failed at verification step', async () => {
            setup();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站4/Station 4');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');

            const submitBtn = screen.getByRole('button', { name: 'Confirm' });
            expect(submitBtn).toBeDisabled();
            expect(submitBtn.title).toContain('should not be open jaw from the last station');
        });

        it('Can create new branch as expected', () => {
            setup();

            fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'stn3' } });
            fireEvent.change(screen.getAllByRole('combobox')[2], { target: { value: 'lineend' } });
            fireEvent.click(screen.getByText('Confirm'));

            expect(mockStore.getState().param.stn_list.stn3.children).toHaveLength(2);
            expect(mockStore.getState().param.stn_list.lineend.parents).toHaveLength(2);
        });

        it('Can reset from and to selections', async () => {
            const { rerender } = setup();
            fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'stn3' } });
            fireEvent.change(screen.getAllByRole('combobox')[2], { target: { value: 'lineend' } });

            expect(screen.queryByDisplayValue(/Please select/)).toBeNull();
            expect(screen.getByDisplayValue(/Station 3/)).not.toBeNull();
            expect(screen.getByDisplayValue(/^End$/)).not.toBeNull();

            rerender(<NewBranchModal isOpen={false} onClose={vi.fn()} />);
            rerender(<NewBranchModal isOpen={true} onClose={vi.fn()} />);

            await waitFor(() => {
                expect(screen.getAllByDisplayValue(/Please select/)).toHaveLength(2);
            });
        });
    });

    describe('NewBranchModal - Preview', () => {
        let mockStore: RootStore;
        const setup = (style?: RmgStyle) => {
            mockStore = createTestStore({
                param: { ...realStore.param, ...(style ? { style } : {}), stn_list: mockStationList },
                helper: { ...realStore.helper, branches },
            });
            return render(<NewBranchModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });
        };

        it('Shows placeholder until both ends are selected and valid', async () => {
            setup();
            const preview = screen.getByRole('group', { name: 'Preview' });
            expect(within(preview).getByText('Select both ends to preview the new branch')).toBeInTheDocument();

            // invalid: open jaw from the last station
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站4/Station 4');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');
            expect(within(preview).getByText('Select both ends to preview the new branch')).toBeInTheDocument();
            expect(within(preview).queryByText('New')).toBeNull();
        });

        it('Previews a branch through one new station, flipping with position', async () => {
            setup();
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站3/Station 3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');

            const preview = screen.getByRole('group', { name: 'Preview' });
            // ends and the single intermediate station, two label lines each
            for (const label of ['車站3', 'Station 3', '車站4', 'Station 4']) {
                expect(within(preview).getByText(label)).toBeInTheDocument();
            }
            // main line End plus the branch's own End terminus
            expect(within(preview).getAllByText('End')).toHaveLength(2);
            expect(within(preview).getAllByText('New')).toHaveLength(1);

            await user.click(screen.getByRole('radio', { name: 'Lower' }));
            expect(within(preview).getAllByText('New')).toHaveLength(1);
        });

        it('Collapses many intermediate stations in the preview', async () => {
            const extendedStationList = {
                ...mockStationList,
                stn4: { ...mockStationList.stn4, children: ['stn6'] },
                stn6: {
                    localisedName: { zh: '車站6', en: 'Station 6' },
                    parents: ['stn4'],
                    children: ['stn7'],
                },
                stn7: {
                    localisedName: { zh: '車站7', en: 'Station 7' },
                    parents: ['stn6'],
                    children: ['lineend'],
                },
                lineend: { ...mockStationList.lineend, parents: ['stn7'] },
            } as any as StationDict;
            mockStore = createTestStore({
                param: { ...realStore.param, stn_list: extendedStationList },
                helper: { ...realStore.helper, branches: getBranches(extendedStationList) },
            });
            render(<NewBranchModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站3/Station 3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');

            const preview = screen.getByRole('group', { name: 'Preview' });
            expect(within(preview).getByText('×3')).toBeInTheDocument();
            expect(within(preview).queryByText('Station 6')).toBeNull();
        });

        it('Previews branch terminus node when ending at the line end', async () => {
            setup();
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站3/Station 3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');

            const preview = screen.getByRole('group', { name: 'Preview' });
            // main line End plus the branch's own End terminus, and one new station
            expect(within(preview).getAllByText('End')).toHaveLength(2);
            expect(within(preview).getAllByText('New')).toHaveLength(1);
        });

        it('Previews one new station bypassing between existing stations', async () => {
            setup();
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站3/Station 3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), '車站4/Station 4');

            const preview = screen.getByRole('group', { name: 'Preview' });
            expect(within(preview).getAllByText('New')).toHaveLength(1);
            expect(within(preview).queryByText('Start')).toBeNull();
            expect(within(preview).queryByText('End')).toBeNull();
        });

        it('Previews an external line as a bottom branch in SHMetro', async () => {
            setup(RmgStyle.SHMetro);
            await user.selectOptions(
                screen.getByRole('combobox', { name: 'Target location' }),
                'Create an external line'
            );
            await user.selectOptions(screen.getByRole('combobox', { name: 'Between' }), '車站3/Station 3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'and' }), 'End');

            const preview = screen.getByRole('group', { name: 'Preview' });
            // external line is a bottom branch: branch terminus (End) + new station
            expect(within(preview).getAllByText('New')).toHaveLength(1);
            expect(within(preview).getAllByText('End')).toHaveLength(2);
            expect(screen.queryByRole('radiogroup', { name: 'Position' })).not.toBeInTheDocument();
        });
    });

    describe('NewBranchModal - SHMetro', () => {
        let mockStore: RootStore;
        const setup = () => render(<NewBranchModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        beforeEach(() => {
            mockStore = createTestStore({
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
        });

        it('Can render where dropdown as expected', () => {
            setup();

            const whereSelect = screen.getByRole('combobox', { name: 'Target location' });
            expect(within(whereSelect).getByRole('option', { name: 'Create a new branch' })).toBeEnabled();
            expect(within(whereSelect).getByRole('option', { name: 'Create an external line' })).toBeEnabled();
        });

        it('Position selection is not available for new branch in SHMetro style', async () => {
            setup();

            await user.selectOptions(
                screen.getByRole('combobox', { name: 'Target location' }),
                'Create an external line'
            );
            expect(screen.queryByRole('radiogroup', { name: 'Position' })).not.toBeInTheDocument();
        });
    });
});
