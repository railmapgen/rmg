import { MonoColour } from '@railmapgen/rmg-palette-resources';
import { fireEvent, screen } from '@testing-library/react';
import { RmgStyle, ShortDirection, type StationInfo, type StationTransfer } from '../../../constants/constants';
import rootReducer from '../../../redux';
import { createTestStore } from '../../../setupTests';
import { render } from '../../../test-utils';
import InterchangeSection from './interchange-section';

const realStore = rootReducer.getState();
const testStationId = realStore.param.stn_list.linestart.children[0];

describe('InterchangeSection', () => {
    it('Can render InterchangeCard with headings as expected', () => {
        const mockStore = createTestStore({
            app: { ...realStore.app, selectedStation: testStationId },
            param: {
                ...realStore.param,
                style: RmgStyle.GZMTR,
                stn_list: {
                    ...realStore.param.stn_list,
                    [testStationId]: {
                        ...realStore.param.stn_list[testStationId],
                        transfer: {
                            groups: [
                                {
                                    lines: [{ name: ['1号线', 'Line 1'] }, { name: ['2号线', 'Line 2'] }],
                                },
                                { lines: [] },
                                { lines: [] },
                            ],
                            osi_names: [],
                            tick_direc: ShortDirection.right,
                        } as any as StationTransfer,
                    } as any as StationInfo,
                },
            },
        });

        render(<InterchangeSection />, { store: mockStore });

        expect(screen.getByRole('group', { name: 'Within-station interchange' })).toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Out-of-station interchange' })).toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Out-of-system interchange' })).toBeInTheDocument();
        const columnsInput = screen.getByRole('textbox', { name: 'Interchange columns' });
        expect(columnsInput).toBeInTheDocument();

        fireEvent.change(columnsInput, { target: { value: '3' } });
        expect(mockStore.getState().param.stn_list[testStationId].int_cols).toBe(2);

        // no add interchange group button
        expect(screen.queryByRole('button', { name: 'Add interchange group' })).not.toBeInTheDocument();
    });

    it('Can handle add interchange group as expected', () => {
        const mockStore = createTestStore({
            app: { ...realStore.app, selectedStation: testStationId },
            param: {
                ...realStore.param,
                style: RmgStyle.GZMTR,
                theme: ['hongkong', 'twl', '#E2231A', MonoColour.white],
                stn_list: {
                    ...realStore.param.stn_list,
                    [testStationId]: {
                        ...realStore.param.stn_list[testStationId],
                        transfer: {
                            groups: [{ lines: [] }, { lines: [] }],
                            osi_names: [],
                            tick_direc: ShortDirection.right,
                        } as any as StationTransfer,
                    } as any as StationInfo,
                },
            },
        });

        render(<InterchangeSection />, { store: mockStore });

        fireEvent.click(screen.getByRole('button', { name: 'Add interchange group' }));

        // new interchange is added to group 2, index 0
        expect(mockStore.getState().param.stn_list[testStationId]).toEqual(
            expect.objectContaining({
                transfer: expect.objectContaining({
                    groups: [
                        { lines: [] },
                        { lines: [] },
                        {
                            lines: [
                                {
                                    theme: ['hongkong', '', '#AAAAAA', '#fff'],
                                    name: ['', ''],
                                },
                            ],
                        },
                    ],
                }),
            })
        );
    });
});
