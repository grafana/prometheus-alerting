import React from 'react';
import { screen } from '@testing-library/react';
import { PluginType } from '@grafana/data';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';

import AppConfig, { AppConfigProps } from './AppConfig';
import {
  mockAlertmanagerDs,
  mockPrometheusDs,
  setMockDataSourceList,
  setMockGrafanaDataSources,
} from '../../test/mocks/grafana-runtime';
import { server } from '../../test/server';
import { renderWithSuspense } from '../../test/utils/renderWithSuspense';
import { sharedStore } from '../../store/store';
import { alertmanagerApi } from '../../api/alertmanager/alertmanager.endpoints';

// Mock AlertmanagerPicker to avoid Combobox canvas issues
vi.mock('../AlertmanagerPicker/AlertmanagerPicker', () => ({
  AlertmanagerPicker: () => <div data-testid="alertmanager-picker" />,
}));

describe('Components/AppConfig', () => {
  let props: AppConfigProps;

  beforeEach(() => {
    vi.clearAllMocks();

    props = {
      plugin: {
        meta: {
          id: 'sample-app',
          name: 'Sample App',
          type: PluginType.app,
          enabled: true,
          jsonData: {},
        },
      },
      query: {},
    } as unknown as AppConfigProps;
  });

  test('renders the Alertmanager selection fieldset', async () => {
    const plugin = { meta: { ...props.plugin.meta, enabled: false } };

    // @ts-ignore - We don't need to provide `addConfigPage()` and `setChannelSupport()` for these tests
    await renderWithSuspense(<AppConfig plugin={plugin} query={props.query} />);

    // AppConfig waits for the data sources to load before rendering anything else.
    expect(await screen.findByRole('group', { name: /alertmanager/i })).toBeInTheDocument();
    expect(screen.getByTestId('alertmanager-picker')).toBeInTheDocument();
  });

  test('shows warning when no alertmanager is configured', async () => {
    setMockDataSourceList([mockPrometheusDs]);

    // @ts-ignore
    await renderWithSuspense(<AppConfig plugin={props.plugin} query={props.query} />);

    // When no alertmanager is selected, should show the warning
    expect(await screen.findByText(/no alertmanager configured/i)).toBeInTheDocument();
  });

  test('shows the HTTP status and data source name when loading the status fails', async () => {
    setMockGrafanaDataSources();
    sharedStore.dispatch(alertmanagerApi.util.resetApiState());
    // Vanilla and Mimir Alertmanagers expose the status endpoint under different proxy paths.
    const badGateway = () => HttpResponse.json({ message: 'bad gateway' }, { status: 502 });
    server.use(
      http.get('/api/datasources/proxy/uid/:uid/api/v2/status', badGateway),
      http.get('/api/datasources/proxy/uid/:uid/alertmanager/api/v2/status', badGateway)
    );

    // @ts-ignore
    await renderWithSuspense(<AppConfig plugin={props.plugin} query={props.query} />);

    expect(await screen.findByText('Error loading Alertmanager status')).toBeInTheDocument();
    expect(screen.getByText(/502/)).toBeInTheDocument();
    expect(screen.getByText(`Data source: ${mockAlertmanagerDs.name}`)).toBeInTheDocument();
  });
});
