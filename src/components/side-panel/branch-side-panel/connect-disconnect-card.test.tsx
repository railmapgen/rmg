import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { BranchStyle, Direction, type StationDict } from '../../../constants/constants';
import rootReducer from '../../../redux';
import { getBranches } from '../../../redux/helper/graph-theory-util';
import { createTestStore } from '../../../setupTests';
import { render } from '../../../test-utils';
import ConnectDisconnectCard from './connect-disconnect-card';

/**
 *                      stn6
 *                    /
 * stn1 - stn2 - stn4 - stn5
 *       \     /
 *        stn3
 */
const mockStationList = {
    linestart: {
        parents: [],
        children: ['stn1'],
        branch: { left: [], right: [] },
        localisedName: { en: 'LINE START' },
    },
    stn1: {
        parents: ['linestart'],
        children: ['stn2', 'stn3'],
        branch: { left: [], right: [BranchStyle.through, 'stn3'] },
        localisedName: { zh: 'Station 1', en: 'Station 1' },
    },
    stn2: {
        parents: ['stn1'],
        children: ['stn4'],
        branch: { left: [], right: [] },
        localisedName: { zh: 'Station 2', en: 'Station 2' },
    },
    stn3: {
        parents: ['stn1'],
        children: ['stn4'],
        branch: { left: [], right: [] },
        localisedName: { zh: 'Station 3', en: 'Station 3' },
    },
    stn4: {
        parents: ['stn2', 'stn3'],
        children: ['stn6', 'stn5'],
        branch: { left: [BranchStyle.through, 'stn3'], right: [BranchStyle.through, 'stn6'] },
        localisedName: { zh: 'Station 4', en: 'Station 4' },
    },
    stn5: {
        parents: ['stn4'],
        children: ['lineend'],
        branch: { left: [], right: [] },
        localisedName: { zh: 'Station 5', en: 'Station 5' },
    },
    stn6: {
        parents: ['stn4'],
        children: ['lineend'],
        branch: { left: [], right: [] },
        localisedName: { zh: 'Station 6', en: 'Station 6' },
    },
    lineend: {
        parents: ['stn6', 'stn5'],
        children: [],
        branch: { left: [BranchStyle.through, 'stn6'], right: [] },
        localisedName: { en: 'LINE END' },
    },
} as any as StationDict;

const branches = getBranches(mockStationList);

const realStore = rootReducer.getState();

describe('ConnectDisconnectCard', () => {
    const user = userEvent.setup();
    describe('ConnectDisconnectCard - branch type 1', () => {
        const mockStore = createTestStore({
            app: {
                ...realStore.app,
                selectedBranch: 2,
            },
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
            helper: {
                ...realStore.helper,
                branches,
            },
        });

        it('Can show connect button if station is not on main line', () => {
            render(<ConnectDisconnectCard direction={Direction.right} />, { store: mockStore });

            expect(screen.getByRole('button', { name: 'Connect to main line' })).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Disconnect from main line' })).not.toBeInTheDocument();
        });

        it('Can preview connection with link marker after selecting target', async () => {
            render(<ConnectDisconnectCard direction={Direction.right} />, { store: mockStore });

            await user.click(screen.getByRole('button', { name: 'Connect to main line' }));
            const preview = await screen.findByRole('group', { name: 'Preview' });
            expect(within(preview).getByText('Select a target station to preview the connection')).toBeInTheDocument();

            await user.click(screen.getByRole('combobox', { name: 'Target station' }));
            await user.click(await screen.findByText('Station 5/Station 5'));

            expect(within(preview).getByRole('img', { name: 'connect' })).toBeInTheDocument();
            expect(within(preview).getAllByText('Station 6')).not.toHaveLength(0);
            expect(within(preview).queryByText('End')).toBeNull();
        });

        it('Does not show through switch when end is line end', () => {
            render(<ConnectDisconnectCard direction={Direction.right} />, { store: mockStore });

            expect(screen.queryByRole('switch', { name: 'Through service' })).not.toBeInTheDocument();
            expect(screen.queryByRole('textbox', { name: 'Station name' })).not.toBeInTheDocument();
        });

        it('Can show disabled disconnect button is station is on main line', () => {
            render(<ConnectDisconnectCard direction={Direction.left} />, { store: mockStore });

            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).toBeDisabled();
        });
    });

    describe('ConnectDisconnectCard - branch type 2', () => {
        const mockStore = createTestStore({
            app: {
                ...realStore.app,
                selectedBranch: 1,
            },
            param: {
                ...realStore.param,
                stn_list: mockStationList,
            },
            helper: {
                ...realStore.helper,
                branches,
            },
        });

        it('Can show enabled disconnect button if it is possible to disconnect', () => {
            render(<ConnectDisconnectCard direction={Direction.left} />, { store: mockStore });

            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).not.toBeDisabled();
        });

        it('Can show disabled disconnect button if it is not possible to disconnect', () => {
            render(<ConnectDisconnectCard direction={Direction.right} />, { store: mockStore });

            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Disconnect from main line' })).toBeDisabled();
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        it('Can toggle through style of this branch end', async () => {
            render(<ConnectDisconnectCard direction={Direction.left} />, { store: mockStore });

            const throughSwitch = screen.getByRole('switch', { name: 'Through service' });
            expect(throughSwitch).toBeChecked();
            await user.click(throughSwitch);
            expect(mockStore.getState().param.stn_list.stn1.branch?.right?.[0]).toBe(BranchStyle.nonThrough);
        });

        it('Can preview disconnection with cross marker and explicit branch end', async () => {
            render(<ConnectDisconnectCard direction={Direction.left} />, { store: mockStore });

            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            await user.click(screen.getByRole('button', { name: 'Disconnect from main line' }));
            const preview = await screen.findByRole('group', { name: 'Preview' });
            expect(within(preview).getByRole('img', { name: 'disconnect' })).toBeInTheDocument();
            expect(within(preview).queryByText('Start')).toBeNull();
            expect(within(preview).getAllByText('Station 3')).not.toHaveLength(0);
        });
    });
});
