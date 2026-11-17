import { useCallback, useEffect, useRef, useState } from 'react';
import { useAsync } from '@react-hookz/web';
import { noop } from 'lodash';

import { PromRuleGroupDTO } from '@grafana/external-rules/vanilla';

import { isLoading as isLoadingState, isUninitialized } from '../../../../hooks/asyncStateGuards';

/**
 * Provides lazy loading for rule groups.
 * Instead of loading all groups at once, it uses a generator to fetch them in batches as needed,
 * which helps with performance when dealing with large numbers of rules.
 *
 * @param createGroupsGenerator - Creates the async generator that yields rule groups in batches.
 *   Called once on mount; the generator is closed on unmount.
 * @param pageSize - Number of groups to display per page
 * @returns Groups loaded so far and controls for navigating through rule groups
 */
export function useLazyLoadPrometheusGroups<TGroup extends PromRuleGroupDTO>(
  createGroupsGenerator: () => AsyncGenerator<TGroup, unknown, unknown>,
  pageSize: number,
  filter?: (group: TGroup) => boolean
) {
  const [groups, setGroups] = useState<TGroup[]>([]);
  const [hasMoreGroups, setHasMoreGroups] = useState<boolean>(true);
  // Whether the data source sent any group at all, matching the filter or not
  const [hasReceivedGroups, setHasReceivedGroups] = useState(false);
  const generatorRef = useRef<AsyncGenerator<TGroup, unknown, unknown>>(undefined);

  const [groupsRequestState, { execute }] = useAsync(async () => {
    const generator = generatorRef.current;
    if (!generator) {
      return;
    }

    // The generator can be closed and replaced while we're fetching (StrictMode remount).
    // Anything it still hands us belongs to the old one and would show up twice.
    const isCurrent = () => generator === generatorRef.current;

    let done = false;
    const currentGroups: TGroup[] = [];

    while (currentGroups.length < pageSize) {
      const generatorResult = await generator.next();
      if (generatorResult.done) {
        done = true;
        break;
      }

      const group = generatorResult.value;
      if (isCurrent()) {
        setHasReceivedGroups(true);
      }
      if (filter && !filter(group)) {
        continue;
      }

      currentGroups.push(group);
    }

    if (!isCurrent()) {
      return;
    }

    if (done) {
      setHasMoreGroups(false);
    }

    setGroups((groups) => groups.concat(currentGroups));
  });

  // useAsync keeps a failure in its state (`error` below), but also hands back the failed promise.
  // Nobody waits on that promise, so without the catch every failed page ends up as an unhandled rejection.
  const fetchMoreGroups = useCallback(() => {
    execute().catch(noop);
  }, [execute]);

  // The generator is created and closed in the same effect, so a StrictMode remount
  // just closes the first one and starts a fresh one.
  useEffect(() => {
    const generator = createGroupsGenerator();
    generatorRef.current = generator;
    fetchMoreGroups();

    return () => {
      generator.return(undefined);
    };
    // Only run on mount. Callers use `key` to start over when their inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The first fetch starts in an effect, after the first render. Count that first render as loading
  // so consumers don't show the empty state for a moment.
  const isLoading = isLoadingState(groupsRequestState) || isUninitialized(groupsRequestState);

  return {
    isLoading,
    error: groupsRequestState.error,
    groups,
    hasReceivedGroups,
    hasMoreGroups,
    fetchMoreGroups,
  };
}
