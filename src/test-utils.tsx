import '@testing-library/jest-dom/vitest';
import { RMMantineProvider } from '@railmapgen/mantine-components';
import type { Store } from '@reduxjs/toolkit';
import { type RenderOptions, render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import i18n from './i18n/config';
import { createTestStore } from './setupTests';

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
    store: Store;
    route?: string;
}

const initialOptions: CustomRenderOptions = {
    store: createTestStore(),
};

interface TestingProviderProps {
    children?: ReactNode;
    store: Store;
    route?: string;
}

export const TestingProvider = (props: TestingProviderProps) => {
    const { children, store, route } = props;

    return (
        <I18nextProvider i18n={i18n}>
            <Provider store={store}>
                <MemoryRouter initialEntries={[route ?? '/']}>
                    <RMMantineProvider>{children}</RMMantineProvider>
                </MemoryRouter>
            </Provider>
        </I18nextProvider>
    );
};

const customRender = (ui: ReactElement, { store, route, ...renderOptions } = initialOptions) => {
    return render(ui, {
        wrapper: props => <TestingProvider store={store} route={route} {...props} />,
        ...renderOptions,
    });
};

export { customRender as render };
