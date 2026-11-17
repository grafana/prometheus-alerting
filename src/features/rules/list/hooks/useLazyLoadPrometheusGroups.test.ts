import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PromRuleGroupFactory } from '../../mocks/rules.fakes';

import { useLazyLoadPrometheusGroups } from './useLazyLoadPrometheusGroups';

describe('useLazyLoadPrometheusGroups', () => {
  // Vitest fails the run on an unhandled rejection, so this also checks that a failed page doesn't leave one behind
  it('keeps a failed page in `error` without leaving the rejection unhandled', async () => {
    const createGroups = async function* () {
      throw new Error('boom');
    };

    const { result } = renderHook(() => useLazyLoadPrometheusGroups(createGroups, 10));

    await waitFor(() => expect(result.current.error).toEqual(new Error('boom')));
  });

  it('remembers that groups came in even when none of them match the filter', async () => {
    const createGroups = async function* () {
      yield PromRuleGroupFactory.build();
    };

    const { result } = renderHook(() => useLazyLoadPrometheusGroups(createGroups, 10, () => false));

    await waitFor(() => expect(result.current.hasMoreGroups).toBe(false));
    expect(result.current.groups).toEqual([]);
    expect(result.current.hasReceivedGroups).toBe(true);
  });

  it('counts the render before the first fetch as loading', () => {
    const createGroups = async function* () {
      yield PromRuleGroupFactory.build();
    };

    const { result } = renderHook(() => useLazyLoadPrometheusGroups(createGroups, 10));

    expect(result.current.isLoading).toBe(true);
  });

  // StrictMode mounts, cleans up and mounts again. The first generator gets closed,
  // so the second mount needs its own, and the first one's page must not be added twice.
  it('loads each page once under StrictMode', async () => {
    const pages = [PromRuleGroupFactory.buildList(2), PromRuleGroupFactory.buildList(1)];
    const createGroups = async function* () {
      for (const page of pages) {
        yield* page;
      }
    };

    const { result } = renderHook(() => useLazyLoadPrometheusGroups(createGroups, 2), { reactStrictMode: true });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.groups).toEqual(pages[0]);
    expect(result.current.hasMoreGroups).toBe(true);

    act(() => result.current.fetchMoreGroups());

    await waitFor(() => expect(result.current.hasMoreGroups).toBe(false));
    expect(result.current.groups).toEqual([...pages[0], ...pages[1]]);
  });
});
