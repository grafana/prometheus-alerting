import { STORAGE_KEYS } from '../constants';
import { mockAlertmanagerDs, mockMimirAlertmanagerDs } from '../test/fixtures/datasources';

import { getInitialDataSourceUID } from './store';

describe('getInitialDataSourceUID', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('picks the Alertmanager from this browser session when it still exists', () => {
    sessionStorage.setItem(STORAGE_KEYS.SELECTED_ALERTMANAGER_UID, mockMimirAlertmanagerDs.uid);

    expect(getInitialDataSourceUID([mockAlertmanagerDs, mockMimirAlertmanagerDs])).toBe(mockMimirAlertmanagerDs.uid);
  });

  it('falls back to the first Alertmanager and remembers it', () => {
    sessionStorage.setItem(STORAGE_KEYS.SELECTED_ALERTMANAGER_UID, 'deleted-alertmanager');

    expect(getInitialDataSourceUID([mockAlertmanagerDs, mockMimirAlertmanagerDs])).toBe(mockAlertmanagerDs.uid);
    expect(sessionStorage.getItem(STORAGE_KEYS.SELECTED_ALERTMANAGER_UID)).toBe(mockAlertmanagerDs.uid);
  });

  it('returns undefined when there are no Alertmanagers', () => {
    expect(getInitialDataSourceUID([])).toBeUndefined();
  });
});
