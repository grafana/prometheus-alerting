import React, { useEffect, useRef } from 'react';
import { useIntersectionObserver } from '@react-hookz/web';

interface LoadMoreHelperProps {
  handleLoad: () => void;
}

export function LoadMoreHelper({ handleLoad }: LoadMoreHelperProps) {
  const intersectionRef = useRef<HTMLDivElement>(null);
  const intersection = useIntersectionObserver<HTMLDivElement>(intersectionRef, {
    root: null,
    threshold: [1],
  });

  useEffect(() => {
    if (!intersection) {
      return;
    }
    // Also load when the helper sits above the visible part of the page. That happens when the page is
    // already scrolled down while the list is still short – for example after filling in a filter near
    // the bottom of the sidebar – and without this the list would never load its first page.
    const scrolledPast = intersection.boundingClientRect.bottom <= 0;
    if (intersection.isIntersecting || scrolledPast) {
      handleLoad();
    }
  }, [intersection, handleLoad]);

  return <div ref={intersectionRef} data-testid="load-more-helper" />;
}
