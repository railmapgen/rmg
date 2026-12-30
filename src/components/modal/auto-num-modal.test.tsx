import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import rootReducer from '../../redux';
import { getBranches } from '../../redux/helper/graph-theory-util';
import { createTestStore, mockSimpleStationList } from '../../setupTests';
import { render } from '../../test-utils';
import AutoNumModal from './auto-num-modal';

const realStore = rootReducer.getState();
const mockStore = createTestStore({
    param: {
        ...realStore.param,
        stn_list: mockSimpleStationList,
    },
    helper: {
        ...realStore.helper,
        branches: getBranches(mockSimpleStationList),
    },
});

describe('AutoNumModal', () => {
    const user = userEvent.setup();

    it('Can disable submit button if starting index is invalid', async () => {
        render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        const confirmButton = screen.getByRole('button', { name: 'Confirm' });
        expect(confirmButton).not.toBeDisabled();

        const fromInput = screen.getByRole('textbox', { name: 'Starting index' });
        expect(fromInput).toHaveDisplayValue('1');

        await user.clear(fromInput);
        expect(fromInput).toHaveDisplayValue('');
        expect(confirmButton).toBeDisabled();

        await user.type(fromInput, 'abc');
        expect(fromInput).toHaveDisplayValue('');
        expect(confirmButton).toBeDisabled();

        await user.type(fromInput, '10');
        expect(fromInput).toHaveDisplayValue('10');
        expect(confirmButton).toBeEnabled();
    });

    it('Can disable submit button if number of digits is invalid', async () => {
        render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

        const confirmButton = screen.getByRole('button', { name: 'Confirm' });
        expect(confirmButton).not.toBeDisabled();

        const maxLengthInput = screen.getByRole('textbox', { name: 'Number of digits' });
        expect(maxLengthInput).toHaveDisplayValue('2');

        await user.clear(maxLengthInput);
        expect(maxLengthInput).toHaveDisplayValue('');
        expect(confirmButton).toBeDisabled();

        await user.type(maxLengthInput, 'abc');
        expect(maxLengthInput).toHaveDisplayValue('');
        expect(confirmButton).toBeDisabled();

        await user.type(maxLengthInput, '3');
        expect(maxLengthInput).toHaveDisplayValue('3');
        expect(confirmButton).toBeEnabled();
    });
    describe('AutoNumModal - Preview', () => {
        it('Previews station codes for the selected branch', () => {
            render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });

            const preview = screen.getByRole('group', { name: 'Preview' });
            // line number 1 with station numbers 01, 02, 03
            expect(within(preview).getAllByText('1')).toHaveLength(3);
            for (const num of ['01', '02', '03']) {
                expect(within(preview).getByText(num)).toBeInTheDocument();
            }
            expect(within(preview).getByText('車站0')).toBeInTheDocument();
        });

        it('Updates preview with starting index, digits and sorting', async () => {
            render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });
            const preview = screen.getByRole('group', { name: 'Preview' });

            await user.clear(screen.getByRole('textbox', { name: 'Starting index' }));
            await user.type(screen.getByRole('textbox', { name: 'Starting index' }), '10');
            await user.clear(screen.getByRole('textbox', { name: 'Number of digits' }));
            await user.type(screen.getByRole('textbox', { name: 'Number of digits' }), '3');
            await user.selectOptions(screen.getByRole('combobox', { name: 'Sorting' }), 'Descending');

            for (const num of ['010', '009', '008']) {
                expect(within(preview).getByText(num)).toBeInTheDocument();
            }
        });

        it('Shows placeholder when inputs are invalid', async () => {
            render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store: mockStore });
            const preview = screen.getByRole('group', { name: 'Preview' });

            await user.clear(screen.getByRole('textbox', { name: 'Starting index' }));
            expect(
                within(preview).getByText('Enter a starting index and number of digits to preview')
            ).toBeInTheDocument();
        });

        it('Collapses many stations to first two, count and last two', () => {
            const stationList = {
                linestart: { parents: [], children: ['stn0'] },
                ...Object.fromEntries(
                    Array.from({ length: 8 }, (_, i) => [
                        `stn${i}`,
                        {
                            parents: [i === 0 ? 'linestart' : `stn${i - 1}`],
                            children: [i === 7 ? 'lineend' : `stn${i + 1}`],
                            localisedName: { zh: `車站${i}`, en: `Station ${i}` },
                        },
                    ])
                ),
                lineend: { parents: ['stn7'], children: [] },
            } as any;
            const store = createTestStore({
                param: { ...realStore.param, stn_list: stationList },
                helper: { ...realStore.helper, branches: getBranches(stationList) },
            });
            render(<AutoNumModal isOpen={true} onClose={vi.fn()} />, { store });

            const preview = screen.getByRole('group', { name: 'Preview' });
            for (const num of ['01', '02', '07', '08']) {
                expect(within(preview).getByText(num)).toBeInTheDocument();
            }
            expect(within(preview).getByText('×4')).toBeInTheDocument();
            expect(within(preview).queryByText('04')).toBeNull();
        });
    });
});
