import { MonoColour } from '@railmapgen/rmg-palette-resources';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import type { ExtendedInterchangeInfo } from '../../../constants/constants';
import { onPaletteAppClipEmit } from '../../../redux/app/app-slice';
import { createTestStore } from '../../../setupTests';
import { render } from '../../../test-utils';
import InterchangeCard from './interchange-card';

const mockInterchangeInfo1: ExtendedInterchangeInfo = {
    theme: ['hongkong', 'tcl', '#F38B00', MonoColour.white],
    name: ['東涌綫', 'Tung Chung Line'],
};
const mockInterchangeInfo2Theme: NonNullable<ExtendedInterchangeInfo['theme']> = [
    'hongkong',
    'ael',
    '#007078',
    MonoColour.white,
];
const mockInterchangeInfo2: ExtendedInterchangeInfo = {
    theme: mockInterchangeInfo2Theme,
    name: ['機場快綫', 'Airport Express'],
};

const mockCallbacks = {
    onAdd: vi.fn(),
    onDelete: vi.fn(),
    onUpdate: vi.fn(),
};

describe('InterchangeCard', () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    it('Can render card with empty interchange list as expected', () => {
        render(<InterchangeCard title="Test group" interchangeList={[]} {...mockCallbacks} />);

        expect(screen.getByText('No interchanges')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Add interchange' }));
        expect(mockCallbacks.onAdd).toBeCalledTimes(1);
        expect(mockCallbacks.onAdd).toBeCalledWith({ theme: ['hongkong', '', '#aaaaaa', '#fff'], name: ['', ''] }); // empty interchange info
    });

    it('Can render card with 1 interchange info as expected', () => {
        render(<InterchangeCard title="Test group" interchangeList={[mockInterchangeInfo1]} {...mockCallbacks} />);

        // colour edit button has desired styles
        const themeButton = screen.getByRole('button', { name: 'Colour' });
        expect(themeButton).toHaveStyle({ color: '#FFFFFF' });
        expect(themeButton.querySelector('.mantine-ColorSwatch-colorOverlay')).toHaveStyle({
            backgroundColor: '#F38B00',
        });

        expect(screen.getByRole('combobox', { name: 'Chinese name' })).toHaveDisplayValue('東涌綫');
        expect(screen.getByRole('combobox', { name: 'English name' })).toHaveDisplayValue('Tung Chung Line');
    });

    it('Can request theme update and receive updated theme from store', async () => {
        const mockStore = createTestStore();
        render(<InterchangeCard title="Test group" interchangeList={[mockInterchangeInfo1]} {...mockCallbacks} />, {
            store: mockStore,
        });

        // click theme button
        fireEvent.click(screen.getByRole('button', { name: 'Colour' }));

        // context receive open event
        expect(mockStore.getState().app.paletteAppClipInput).toEqual(mockInterchangeInfo1.theme);
        expect(mockStore.getState().app.paletteAppClipOutput).toBeUndefined();

        // rerender with next context
        await act(async () => {
            mockStore.dispatch(onPaletteAppClipEmit(mockInterchangeInfo2Theme));
        });

        // update theme to parent
        expect(mockCallbacks.onUpdate).toBeCalledTimes(1);
        expect(mockCallbacks.onUpdate).toBeCalledWith(0, {
            ...mockInterchangeInfo1,
            theme: mockInterchangeInfo2.theme,
        });
    });

    it('Can duplicate and delete interchange info as expected', () => {
        render(<InterchangeCard title="Test group" interchangeList={[mockInterchangeInfo1]} {...mockCallbacks} />);

        // copy current interchange info
        fireEvent.click(screen.getByRole('button', { name: 'Copy interchange' }));
        expect(mockCallbacks.onAdd).toBeCalledTimes(1);
        expect(mockCallbacks.onAdd).toBeCalledWith(mockInterchangeInfo1); // current info

        // delete current interchange info
        fireEvent.click(screen.getByRole('button', { name: 'Delete interchange' }));
        expect(mockCallbacks.onDelete).toBeCalledTimes(1);
        expect(mockCallbacks.onDelete).toBeCalledWith(0); // current index
    });

    it('Can render card with multiple interchange info as expected', () => {
        render(
            <InterchangeCard
                title="Test group"
                interchangeList={[mockInterchangeInfo1, mockInterchangeInfo2]}
                {...mockCallbacks}
            />
        );

        // only the first stack has labels
        const stack0 = screen.getByTestId('interchange-card-stack-0');
        within(stack0)
            .getAllByRole('combobox')
            .forEach(el => {
                expect(el).toHaveAccessibleName();
            });
        expect(within(stack0).queryByRole('button', { name: 'Copy interchange' })).not.toBeInTheDocument();
        expect(within(stack0).getByRole('button', { name: 'Delete interchange' })).toBeInTheDocument();

        // only the last stack has copy button
        const stack1 = screen.getByTestId('interchange-card-stack-1');
        within(stack1)
            .getAllByRole('combobox')
            .forEach(el => {
                expect(el).not.toHaveAccessibleName();
            });
        expect(within(stack1).getByRole('button', { name: 'Copy interchange' })).toBeInTheDocument();
        expect(within(stack1).getByRole('button', { name: 'Delete interchange' })).toBeInTheDocument();
    });
});
