import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';

import { STORAGE_KEYS } from '../constants';
import dataSourceReducer, { setDataSourceUID } from './datasourceSlice';
import { supportedRulesSourceTypes } from '../api/rules/flavors/registry';
import { AlertmanagerDataSourceSettings } from '../types/datasources';
import { loadDataSourceCatalog } from '../utils/dataSourceCatalog';
import { alertmanagerApi } from '../api/alertmanager/alertmanager.endpoints';
import { featureDiscoveryApi } from '../api/rules/featureDiscovery.endpoints';
import { prometheusApi } from '../api/rules/prometheus.endpoints';
import { rulerApi } from '../api/rules/ruler.endpoints';

/**
 * Create the plugin store, optionally preselecting an Alertmanager data source.
 *
 * When `initialDataSourceUID` is omitted the `dataSource` slice is left to its own initial state
 * rather than being preloaded with a placeholder – the slice stays the single owner of what
 * "nothing selected" looks like.
 */
export const createStore = (initialDataSourceUID?: string) => {
  const store = configureStore({
    reducer: {
      dataSource: dataSourceReducer,
      [alertmanagerApi.reducerPath]: alertmanagerApi.reducer,
      [prometheusApi.reducerPath]: prometheusApi.reducer,
      [featureDiscoveryApi.reducerPath]: featureDiscoveryApi.reducer,
      [rulerApi.reducerPath]: rulerApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(
        alertmanagerApi.middleware,
        prometheusApi.middleware,
        featureDiscoveryApi.middleware,
        rulerApi.middleware
      ),
    preloadedState: initialDataSourceUID ? { dataSource: { selectedUID: initialDataSourceUID } } : undefined,
  });

  setupListeners(store.dispatch);

  return store;
};

/**
 * Pick the Alertmanager to start with: the one from this browser session if it still exists,
 * otherwise the first one. Returns `undefined` when there are none – the UI shows a dedicated
 * "no Alertmanager configured" page for that.
 */
export function getInitialDataSourceUID(availableAlertmanagers: AlertmanagerDataSourceSettings[]): string | undefined {
  const storedUID = sessionStorage.getItem(STORAGE_KEYS.SELECTED_ALERTMANAGER_UID);

  if (storedUID && availableAlertmanagers.some((am) => am.uid === storedUID)) {
    return storedUID;
  }

  const firstAlertmanager = availableAlertmanagers.at(0);
  if (firstAlertmanager) {
    // Store it in sessionStorage for next time
    sessionStorage.setItem(STORAGE_KEYS.SELECTED_ALERTMANAGER_UID, firstAlertmanager.uid);
    return firstAlertmanager.uid;
  }

  return undefined;
}

/**
 * Shared Redux store instance used by both App and AppConfig components.
 * This ensures a single source of truth for the entire plugin.
 */
export const sharedStore = createStore();

let preparing: Promise<void> | undefined;

/**
 * Load the data sources and select the starting Alertmanager. App and AppConfig wait for this
 * (with `use()`) before rendering. Returns the same promise every time, so it only runs once.
 */
export function prepareSharedStore(): Promise<void> {
  preparing ??= loadDataSourceCatalog(['alertmanager', ...supportedRulesSourceTypes]).then(
    ({ alertmanagers }) => {
      const initialUID = getInitialDataSourceUID(alertmanagers);
      if (initialUID) {
        sharedStore.dispatch(setDataSourceUID(initialUID));
      }
    },
    (error: unknown) => {
      preparing = undefined;
      throw error;
    }
  );

  return preparing;
}

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
