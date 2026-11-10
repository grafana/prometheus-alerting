import { describe, it, expect } from 'vitest';
import { addUniqueIdentifierToRoute, computeInheritedTree, findExistingRoute, findRouteInTree } from './routes.utils';

describe('routes.utils', () => {
  describe('computeInheritedTree', () => {
    it('fills empty settings from the parent, all the way down, and leaves set ones and matchers alone', () => {
      const tree = computeInheritedTree({
        id: 'root',
        receiver: 'root',
        group_by: ['alertname'],
        group_wait: '30s',
        matchers: ['team="a"'],
        routes: [
          {
            id: 'child',
            receiver: '',
            group_by: [],
            group_wait: '10s',
            routes: [{ id: 'grandchild' }],
          },
        ],
      });

      const child = tree.routes?.[0];
      expect(child).toMatchObject({ receiver: 'root', group_by: ['alertname'], group_wait: '10s' });
      expect(child?.matchers).toBeUndefined();
      expect(child?.routes?.[0]).toMatchObject({ receiver: 'root', group_by: ['alertname'], group_wait: '10s' });
    });
  });

  describe('findExistingRoute', () => {
    it('returns the exact nested route', () => {
      const routeTree = addUniqueIdentifierToRoute({
        receiver: 'default',
        routes: [{ receiver: 'parent', routes: [{ receiver: 'nested' }] }],
      });
      const nestedRoute = routeTree.routes?.[0].routes?.[0];

      expect(nestedRoute).toBeDefined();
      expect(findExistingRoute(nestedRoute?.id ?? '', routeTree)).toBe(nestedRoute);
      expect(findExistingRoute('missing', routeTree)).toBeUndefined();
    });
  });

  describe('findRouteInTree', () => {
    it('returns the route, its parent and its position in the parent', () => {
      const routeTree = addUniqueIdentifierToRoute({
        receiver: 'default',
        routes: [{ receiver: 'first' }, { receiver: 'second' }],
      });
      const second = routeTree.routes![1];

      const [match, parent, position] = findRouteInTree(routeTree, second.id);

      expect(match).toBe(second);
      expect(parent).toBe(routeTree);
      expect(position).toBe(1);
    });

    it('returns nothing when the route is not in the tree', () => {
      const routeTree = addUniqueIdentifierToRoute({ receiver: 'default' });

      expect(findRouteInTree(routeTree, 'missing')).toEqual([undefined, undefined, undefined]);
    });
  });
});
