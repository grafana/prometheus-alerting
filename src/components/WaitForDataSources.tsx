import React, { Suspense, use } from 'react';
import { t } from '@grafana/i18n';
import { LoadingPlaceholder } from '@grafana/ui';

import { prepareSharedStore } from '../store/store';

/**
 * Shows a loading message until the plugin's data sources are loaded, then renders `children`.
 *
 * Everything inside can read data sources without waiting (see utils/dataSourceCatalog.ts). If
 * loading fails, the error is thrown to the nearest error boundary.
 */
export function WaitForDataSources({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingPlaceholder text={t('app.loading-data-sources', 'Loading data sources...')} />}>
      <DataSourcesLoaded>{children}</DataSourcesLoaded>
    </Suspense>
  );
}

function DataSourcesLoaded({ children }: { children: React.ReactNode }) {
  // Suspends until the promise resolves. prepareSharedStore() hands back the same promise each
  // time, so this doesn't start a new load on every render.
  use(prepareSharedStore());

  return children;
}
