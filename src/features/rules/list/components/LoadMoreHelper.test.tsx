import React from 'react';
import { render } from '@testing-library/react';
import { useIntersectionObserver } from '@react-hookz/web';

import { LoadMoreHelper } from './LoadMoreHelper';

vi.mock('@react-hookz/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@react-hookz/web')>()),
  useIntersectionObserver: vi.fn(),
}));

const mockUseIntersectionObserver = vi.mocked(useIntersectionObserver);

function entryAt({ isIntersecting, bottom }: { isIntersecting: boolean; bottom: number }) {
  // Only the fields LoadMoreHelper reads
  return { isIntersecting, boundingClientRect: { bottom } } as IntersectionObserverEntry;
}

describe('LoadMoreHelper', () => {
  it.each([
    { case: 'is on screen', isIntersecting: true, bottom: 100, loads: true },
    { case: 'is above the visible part of the page', isIntersecting: false, bottom: -6, loads: true },
    { case: 'is below the visible part of the page', isIntersecting: false, bottom: 2000, loads: false },
  ])('loads=$loads when the helper $case', ({ isIntersecting, bottom, loads }) => {
    mockUseIntersectionObserver.mockReturnValue(entryAt({ isIntersecting, bottom }));
    const handleLoad = vi.fn();

    render(<LoadMoreHelper handleLoad={handleLoad} />);

    expect(handleLoad).toHaveBeenCalledTimes(loads ? 1 : 0);
  });

  it('does not load before the observer has reported', () => {
    mockUseIntersectionObserver.mockReturnValue(undefined);
    const handleLoad = vi.fn();

    render(<LoadMoreHelper handleLoad={handleLoad} />);

    expect(handleLoad).not.toHaveBeenCalled();
  });
});
