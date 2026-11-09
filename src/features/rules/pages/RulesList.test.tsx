import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import RulesPage from './RulesList';
import { setMockDataSourceList } from '../../../test/mocks/grafana-runtime';
import { createTestWrapper, TestMemoryRouter } from '../../../test/utils/test-wrapper';

vi.mock('@grafana/runtime', async () => ({
  ...(await vi.importActual('@grafana/runtime')),
  PluginPage: ({ children }: { children: React.ReactNode }) => <div data-testid="plugin-page">{children}</div>,
}));

// The list views issue real queries against the data sources, which is not what these tests are about.
vi.mock('../list/GroupedView', () => ({
  GroupedView: () => <div data-testid="grouped-view" />,
}));

vi.mock('../list/FilterView', () => ({
  FilterView: () => <div data-testid="filter-view" />,
}));

function renderRulesPage(path = '/rules') {
  const Wrapper = createTestWrapper();
  return render(
    <Wrapper>
      <TestMemoryRouter initialEntries={[path]}>
        <RulesPage />
      </TestMemoryRouter>
    </Wrapper>
  );
}

describe('RulesPage', () => {
  beforeEach(() => {});

  it('shows an empty state when no rules data sources are configured', () => {
    // No data sources at all, Prometheus-compatible or otherwise.
    setMockDataSourceList([]);

    renderRulesPage();

    expect(screen.getByText('No rules data sources configured')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add data source/i })).toBeInTheDocument();
    expect(screen.queryByTestId('grouped-view')).not.toBeInTheDocument();
  });

  it('shows the empty state instead of the filter view when filters are active', () => {
    // No data sources at all, Prometheus-compatible or otherwise.
    setMockDataSourceList([]);

    renderRulesPage('/rules?search=namespace:my-namespace');

    expect(screen.getByText('No rules data sources configured')).toBeInTheDocument();
    expect(screen.queryByTestId('filter-view')).not.toBeInTheDocument();
  });

  it('renders the grouped view when rules sources exist', () => {
    renderRulesPage();

    expect(screen.queryByText('No rules data sources configured')).not.toBeInTheDocument();
    expect(screen.getByTestId('grouped-view')).toBeInTheDocument();
  });
});
