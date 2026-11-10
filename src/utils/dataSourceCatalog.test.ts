import { getDataSourceInstanceList, getDataSourceInstanceSettings } from '@grafana/runtime';
import { vi } from 'vitest';

import { DataSourceInstanceSettingsFactory } from '../test/fixtures/datasources';

vi.mock('@grafana/runtime', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@grafana/runtime')>()),
  getDataSourceInstanceList: vi.fn(),
  getDataSourceInstanceSettings: vi.fn(),
}));

const prometheus = DataSourceInstanceSettingsFactory.build({ uid: 'prom', type: 'prometheus' });
const alertmanager = DataSourceInstanceSettingsFactory.build({ uid: 'am', type: 'alertmanager' });

// The catalog keeps what it loaded in the module itself, and the test setup fills it. Import a fresh
// copy for every test so each one starts with nothing loaded.
async function importFreshCatalog() {
  vi.resetModules();
  return import('./dataSourceCatalog');
}

// The short version of a data source that Grafana's list call returns.
function toListItem({ uid, name, type, meta, readOnly, isDefault }: typeof prometheus) {
  return { uid, name, type, meta, readOnly, isDefault: isDefault ?? false };
}

function mockGrafanaDataSources(list: Array<typeof prometheus>) {
  vi.mocked(getDataSourceInstanceList).mockResolvedValue(list.map(toListItem));
  vi.mocked(getDataSourceInstanceSettings).mockImplementation(async (ref) => list.find((ds) => ds.uid === ref));
}

describe('dataSourceCatalog', () => {
  beforeEach(() => {
    vi.mocked(getDataSourceInstanceList).mockReset();
    vi.mocked(getDataSourceInstanceSettings).mockReset();
  });

  it('throws when read before anything is loaded', async () => {
    const { getDataSourceCatalog } = await importFreshCatalog();

    expect(() => getDataSourceCatalog()).toThrow('Data sources are not loaded yet');
  });

  it('loads the full settings of each listed data source and splits out the Alertmanagers', async () => {
    mockGrafanaDataSources([prometheus, alertmanager]);
    const { loadDataSourceCatalog, getDataSourceCatalog, getLoadedDataSourceSettings } = await importFreshCatalog();

    await loadDataSourceCatalog(['prometheus', 'alertmanager']);

    expect(getDataSourceInstanceList).toHaveBeenCalledWith({ type: ['prometheus', 'alertmanager'] });
    expect(getDataSourceCatalog()).toEqual({ list: [prometheus, alertmanager], alertmanagers: [alertmanager] });
    expect(getLoadedDataSourceSettings('prom')).toBe(prometheus);
    expect(getLoadedDataSourceSettings('missing')).toBeUndefined();
  });

  it('skips data sources whose settings Grafana no longer has', async () => {
    vi.mocked(getDataSourceInstanceList).mockResolvedValue([
      toListItem(prometheus),
      toListItem({ ...prometheus, uid: 'deleted', name: 'Deleted' }),
    ]);
    vi.mocked(getDataSourceInstanceSettings).mockImplementation(async (ref) =>
      ref === 'prom' ? prometheus : undefined
    );
    const { loadDataSourceCatalog } = await importFreshCatalog();

    expect((await loadDataSourceCatalog(['prometheus'])).list).toEqual([prometheus]);
  });

  it('only loads once, and returns the same promise every time', async () => {
    mockGrafanaDataSources([prometheus]);
    const { loadDataSourceCatalog } = await importFreshCatalog();

    const first = loadDataSourceCatalog(['prometheus']);
    const second = loadDataSourceCatalog(['prometheus']);
    await first;

    expect(second).toBe(first);
    expect(getDataSourceInstanceList).toHaveBeenCalledTimes(1);
  });

  it('tries again on the next call when loading failed', async () => {
    vi.mocked(getDataSourceInstanceList).mockRejectedValueOnce(new Error('boom'));
    const { loadDataSourceCatalog } = await importFreshCatalog();

    await expect(loadDataSourceCatalog(['prometheus'])).rejects.toThrow('boom');

    mockGrafanaDataSources([prometheus]);
    expect((await loadDataSourceCatalog(['prometheus'])).list).toEqual([prometheus]);
  });

  it('uses data sources set directly instead of loading them', async () => {
    const { buildDataSourceCatalog, setDataSourceCatalog, loadDataSourceCatalog } = await importFreshCatalog();

    setDataSourceCatalog(buildDataSourceCatalog([alertmanager]));

    expect((await loadDataSourceCatalog(['alertmanager'])).alertmanagers).toEqual([alertmanager]);
    expect(getDataSourceInstanceList).not.toHaveBeenCalled();
  });
});
