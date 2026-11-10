import { act, render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

/**
 * `render()`, but it also waits for components that suspend with React's `use()`.
 *
 * Plain `render()` doesn't: React only retries a suspended component inside an async `act()`, so
 * without this the test keeps seeing the Suspense fallback. App and AppConfig need it, because they
 * wait for the data sources with `use()` before rendering.
 */
export function renderWithSuspense(ui: ReactElement): Promise<RenderResult> {
  return act(async () => render(ui));
}
