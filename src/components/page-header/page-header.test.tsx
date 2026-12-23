import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import rootReducer from '../../redux';
import { createTestStore } from '../../setupTests';
import { render } from '../../test-utils';
import * as utils from '../../util/utils';
import PageHeader from './page-header';

const realStore = rootReducer.getState();
const mockStore = createTestStore({
    app: {
        ...realStore.app,
        paramConfig: {
            id: 'test-id',
        },
    },
});

const downloadAsSpy = vi.spyOn(utils, 'downloadAs').mockResolvedValue();

describe('DownloadActions', () => {
    it.skip('Can download configuration file as expected', async () => {
        const user = userEvent.setup();
        render(<PageHeader />, { store: mockStore });

        await user.click(screen.getByRole('button', { name: 'Downloads' }));
        await user.click(screen.getByText('Configuration file'));

        expect(downloadAsSpy).toBeCalledTimes(1);
        expect(downloadAsSpy).toBeCalledWith(
            expect.stringContaining('.json'),
            'application/json',
            expect.stringContaining('version')
        );
    });
});
