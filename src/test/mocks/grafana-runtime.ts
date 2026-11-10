/**
 * Mocks for @grafana/runtime that can't be handled by MSW.
 * These are for synchronous config/service lookups that don't make HTTP requests.
 */

import { CurrentUser, DataSourceInstanceSettings, OrgRole } from '@grafana/data';
import { config, setCurrentUser } from '@grafana/runtime';

import { buildDataSourceCatalog, setDataSourceCatalog } from '../../utils/dataSourceCatalog';

import {
  mockDatasourcesConfig,
  mockAlertmanagerDs,
  mockLokiDs,
  mockMimirDs,
  mockPrometheusDs,
} from '../fixtures/datasources';

/**
 * Mock Grafana runtime config with datasources
 */
export const mockGrafanaConfig = {
  datasources: mockDatasourcesConfig,
  bootData: {
    user: {
      isSignedIn: true,
      orgId: 1,
      orgName: 'Main Org.',
      name: 'Admin',
      login: 'admin',
      email: 'admin@localhost',
    },
  },
  appSubUrl: '',
  alertingEnabled: true,
  unifiedAlertingEnabled: true,
};

const mockCurrentUser = {
  isSignedIn: true,
  id: 1,
  uid: 'test-user',
  externalUserId: '',
  login: 'test-user',
  email: 'test-user@example.com',
  name: 'Test User',
  theme: 'dark',
  orgCount: 1,
  orgId: 1,
  orgName: 'Main Org.',
  orgRole: OrgRole.Admin,
  isGrafanaAdmin: false,
  gravatarUrl: '',
  timezone: 'browser',
  weekStart: '',
  language: 'en-US',
  permissions: {},
  analytics: { identifier: 'test-user' },
  authenticatedBy: 'password',
} satisfies CurrentUser;

/**
 * Restore the standard data sources used by most unit tests. Pass overrides to add or replace
 * individual data sources, keyed by UID.
 *
 * The plugin reads data sources from the catalog it loads at startup (utils/dataSourceCatalog.ts),
 * so this fills that catalog directly.
 */
export function setMockGrafanaDataSources(overrides: typeof mockDatasourcesConfig = {}) {
  setMockDataSourceList(Object.values({ ...mockDatasourcesConfig, ...overrides }));
}

/** Make exactly these data sources the loaded ones. Pass an empty list for "nothing configured". */
export function setMockDataSourceList(list: DataSourceInstanceSettings[]) {
  setDataSourceCatalog(buildDataSourceCatalog(list));
}

/**
 * Set up Grafana runtime mocks.
 * Call this in beforeAll or at the top of jest-setup.
 */
export function setupGrafanaRuntimeMocks() {
  // Apply mocks
  setMockGrafanaDataSources();
  setCurrentUser(mockCurrentUser);

  // Grafana ships this as true (datasources.default_manage_alerts_ui_toggle), so data sources that
  // never set `manageAlerts` are managed from the alerting UI. Without it the runtime config would
  // report `undefined` here and every such data source would look opted out.
  (config as any).defaultDatasourceManageAlertsUiToggle = true;
}

/**
 * Reset Grafana runtime mocks to original state.
 * Call this in afterEach to ensure test isolation.
 */
export function resetGrafanaRuntimeMocks() {
  setMockGrafanaDataSources();
  mockCurrentUser.permissions = {};
}

export function setCurrentUserPermissions(...permissions: string[]) {
  mockCurrentUser.permissions = Object.fromEntries(permissions.map((permission) => [permission, true]));
}

/**
 * Re-export mock datasources for convenience
 */
export { mockAlertmanagerDs, mockLokiDs, mockMimirDs, mockPrometheusDs };
