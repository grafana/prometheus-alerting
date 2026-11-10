import { AlertmanagerDataSourceSettings } from 'types/datasources';

import { getDataSourceCatalog } from '../utils/dataSourceCatalog';

/**
 * Hook to get all available Alertmanager data sources configured in Grafana.
 *
 * @returns Array of DataSourceInstanceSettings for all Alertmanager data sources
 */
export function useAvailableAlertmanagers(): AlertmanagerDataSourceSettings[] {
  // Loaded once before the app renders, so this is the same array on every render.
  return getDataSourceCatalog().alertmanagers;
}
