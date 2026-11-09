import { DataSourceInstanceSettings } from '@grafana/data';
import { getDataSourceInstanceList, getDataSourceInstanceSettings } from '@grafana/runtime/unstable';

import { AlertmanagerDataSourceSettings } from '../types/datasources';

/**
 * The data sources this plugin works with, loaded once when the plugin starts.
 *
 * Grafana is moving to loading data sources on demand, so plugins can't read them straight from
 * boot data (`config.datasources`) any more. We load the ones we care about up front with the
 * async API, and everything else reads from here without waiting.
 *
 * The async API comes from `@grafana/runtime/unstable` because Grafana 13.2, our oldest supported
 * version, only has it there. 13.3 also exports it from `@grafana/runtime` itself; switch to that
 * once 13.3 is the oldest version we support.
 *
 * Data sources added or changed after the plugin loaded show up after a page reload — the same as
 * with `config.datasources`.
 */
export interface DataSourceCatalog {
  list: DataSourceInstanceSettings[];
  alertmanagers: AlertmanagerDataSourceSettings[];
}

let catalog: DataSourceCatalog | undefined;
let loading: Promise<DataSourceCatalog> | undefined;

export function buildDataSourceCatalog(list: DataSourceInstanceSettings[]): DataSourceCatalog {
  return {
    list,
    alertmanagers: list.filter((ds) => ds.type === 'alertmanager'),
  };
}

/**
 * Load the data sources of the given types. Only the first call does any work; later calls get the
 * same promise back, which is what React's `use()` needs. If loading fails the next call tries again.
 */
export function loadDataSourceCatalog(types: string[]): Promise<DataSourceCatalog> {
  loading ??= fetchDataSourceCatalog(types).then(
    (loaded) => {
      catalog = loaded;
      return loaded;
    },
    (error: unknown) => {
      loading = undefined;
      throw error;
    }
  );

  return loading;
}

async function fetchDataSourceCatalog(types: string[]): Promise<DataSourceCatalog> {
  // The list only has name, type and uid. We need jsonData too (Alertmanager implementation,
  // "manage alerts" switch), so look up the full settings of each one.
  const items = await getDataSourceInstanceList({ type: types });
  const settings = await Promise.all(items.map((item) => getDataSourceInstanceSettings(item.uid)));

  return buildDataSourceCatalog(settings.filter((ds) => ds !== undefined));
}

/**
 * The loaded data sources. Throws when called before {@link loadDataSourceCatalog} has finished —
 * the app doesn't render anything until it has, so this only happens if something runs outside it.
 */
export function getDataSourceCatalog(): DataSourceCatalog {
  if (!catalog) {
    throw new Error('Data sources are not loaded yet. Call loadDataSourceCatalog() first.');
  }

  return catalog;
}

/** Settings for one of the loaded data sources, or `undefined` if we didn't load it. */
export function getLoadedDataSourceSettings(uid: string): DataSourceInstanceSettings | undefined {
  return getDataSourceCatalog().list.find((ds) => ds.uid === uid);
}

/**
 * Replace the loaded data sources. Tests use this to set up their data sources without going
 * through Grafana's API.
 */
export function setDataSourceCatalog(next: DataSourceCatalog): void {
  catalog = next;
  loading = Promise.resolve(next);
}
