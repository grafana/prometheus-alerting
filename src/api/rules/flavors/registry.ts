import { getDataSourceInstanceSettings } from '@grafana/plugin-compat/datasources';
import type { FlavorContext, RulesSourceFlavor } from '@grafana/external-rules/ruler';

import { createRulerTransport } from './transport';
import { vanillaFlavor } from './vanilla';
import { getLoadedDataSourceSettings } from '../../../utils/dataSourceCatalog';

/**
 * Every rules-source flavor the plugin supports, one entry per Grafana data source type.
 *
 * This is the one place a flavor gets added, and everything else -- the data source picker,
 * rule-editor validation, and the rules-source list -- follows from what's listed here.
 * Removing an entry removes that flavor everywhere.
 *
 * Note this is keyed by data source type, not by application: Prometheus, Mimir, and Cortex
 * all register as the same `prometheus` data source type, and are only told apart later, at
 * runtime, by `discoverFeatures`.
 */
export const flavors: Record<string, RulesSourceFlavor> = {
  prometheus: vanillaFlavor({
    promRulesPath: 'api/v1/rules',
    queryPath: 'api/v1/query',
    probeBuildInfo: true,
    applicationWithoutBuildInfo: 'cortex',
    ruler: { path: 'config/v1/rules', probePath: 'api/v1/ruler/test/test' },
  }),
  loki: vanillaFlavor({
    promRulesPath: 'prometheus/api/v1/rules',
    queryPath: 'loki/api/v1/query',
    probeBuildInfo: false,
    applicationWithoutBuildInfo: 'loki',
    ruler: { path: 'api/prom/rules', probePath: 'api/prom/rules' },
  }),
};

/** Data source plugin types that can act as a rules source. */
export const supportedRulesSourceTypes = Object.keys(flavors);

export function isSupportedRulesSourceType(type: string): boolean {
  return Object.hasOwn(flavors, type);
}

/**
 * Resolves the flavor for a data source, or `undefined` when the data source is missing or its
 * type is not a supported rules source. Callers on a path where the data source is already known
 * to be supported should prefer {@link getFlavorOrThrow}.
 */
export function getFlavor(dataSourceUid: string): RulesSourceFlavor | undefined {
  const settings = getLoadedDataSourceSettings(dataSourceUid);

  return settings ? flavors[settings.type] : undefined;
}

export function getFlavorOrThrow(dataSourceUid: string): RulesSourceFlavor {
  const settings = getLoadedDataSourceSettings(dataSourceUid);

  if (!settings) {
    throw new Error(`Could not find datasource settings for ${dataSourceUid}`);
  }

  const flavor = flavors[settings.type];

  if (!flavor) {
    throw new Error(`Unsupported rules datasource type: ${settings.type}`);
  }

  return flavor;
}

/**
 * Async variant of {@link getFlavorOrThrow}. Asks Grafana directly instead of reading the data
 * sources we loaded at startup, so it also works for a data source we didn't load (feature
 * discovery can be asked about any UID, for example one from the URL).
 */
export async function resolveFlavorOrThrow(dataSourceUid: string): Promise<RulesSourceFlavor> {
  const settings = await getDataSourceInstanceSettings(dataSourceUid);

  if (!settings) {
    throw new Error(`Data source with uid "${dataSourceUid}" not found`);
  }

  const flavor = flavors[settings.type];

  if (!flavor) {
    throw new Error(`Unsupported rules datasource type: ${settings.type}`);
  }

  return flavor;
}

/** Builds the context handed to a flavor: its data source UID and a transport bound to it. */
export function flavorContext(dataSourceUid: string): FlavorContext {
  return { dataSourceUid, transport: createRulerTransport(dataSourceUid) };
}
