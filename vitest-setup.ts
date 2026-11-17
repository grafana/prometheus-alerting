/// <reference types="vitest/globals" />

// Vitest setup file
import React from 'react';
import { vi } from 'vitest';
import type { Window as HappyDOMWindow } from 'happy-dom';
import '@testing-library/jest-dom/vitest';

// Import MSW server
import { server } from './src/test/server';

// Import mocks
import { setupGrafanaRuntimeMocks, resetGrafanaRuntimeMocks } from './src/test/mocks/grafana-runtime';
import { setupMockBackendSrv } from './src/test/mocks/backend-srv';

// Import handler reset functions
import { resetRulerState } from './src/test/handlers/ruler';
import { resetMimirAlertmanagerState } from './src/test/handlers/mimir-alertmanager';
import { resetVanillaAlertmanagerState } from './src/test/handlers/alertmanager';

/**
 * React InlineSVG Mock
 * Due to the @grafana/ui Icon component making fetch requests to
 * `/public/img/icon/<icon_name>.svg` we need to mock react-inlinesvg to prevent
 * the failed fetch requests from displaying errors in console. The real icon also
 * updates its state once the SVG arrives, which React reports as an `act(...)` warning
 * because by then the test has moved on.
 *
 * react-inlinesvg is listed in our own devDependencies only so this mock works: without
 * that, the name resolves to nothing here and the copy @grafana/ui loads is left alone.
 * Keep its version the same as the one @grafana/ui depends on.
 */
vi.mock('react-inlinesvg', () => {
  return {
    default: ({ src }: { src: string }) => {
      // testId will be the file name without extension (e.g. `public/img/icons/angle-double-down.svg` -> `angle-double-down`)
      const SVG_FILE_NAME_REGEX = /(.+)\/(.+)\.svg$/;
      const testId = src.replace(SVG_FILE_NAME_REGEX, '$2');
      return React.createElement('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        'data-testid': testId,
        viewBox: '0 0 24 24',
      });
    },
  };
});

/**
 * ResizeObserver Mock
 * Required for @grafana/ui components that use ResizeObserver (e.g. TruncatedText).
 * vi.fn().mockImplementation is not constructable with `new` in Vitest 4.x, so we
 * use a proper class instead.
 */
class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

/**
 * Canvas Mock
 * Required for @grafana/ui components that use measureText
 * Happy DOM provides HTMLCanvasElement but we need to mock getContext for testing
 */
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    measureText: vi.fn(() => ({ width: 100 })),
    fillText: vi.fn(),
    clearRect: vi.fn(),
    getImageData: vi.fn(() => ({ data: [] })),
    putImageData: vi.fn(),
    createImageData: vi.fn(() => []),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
  })) as any;
}

/**
 * HTML5 doctype
 * happy-dom starts with a document that has no doctype, and @hello-pangea/dnd (the drag and drop
 * library) warns about that every time it renders. A real Grafana page has one.
 */
if (!document.doctype) {
  document.insertBefore(document.implementation.createDocumentType('html', '', ''), document.documentElement);
}

/**
 * Answer icon requests inside happy-dom
 *
 * Some icon requests to `/public/build/img/icons/...` still get past the react-inlinesvg mock
 * above. Without this, two tests time out when the whole suite runs.
 *
 * MSW used to answer those, but MSW 3 sometimes hands the connection to the real
 * `localhost:3000` before it has read the request, usually when the machine is busy running the
 * whole suite. When a test ends, happy-dom aborts any fetch that is still going, and each of
 * those prints a "socket hang up" error. If `mise run server` is running, the requests even reach
 * the local Grafana.
 *
 * Answering here means icon requests never leave happy-dom, so MSW doesn't see them.
 */
const happyDOM: HappyDOMWindow['happyDOM'] | undefined = Reflect.get(globalThis, 'happyDOM');
if (happyDOM) {
  happyDOM.settings.fetch.interceptor = {
    beforeAsyncRequest: async ({ request, window }) => {
      if (new URL(request.url).pathname.startsWith('/public/build/img/icons/')) {
        return new window.Response('<svg xmlns="http://www.w3.org/2000/svg"/>', {
          headers: { 'Content-Type': 'image/svg+xml' },
        });
      }
      return undefined;
    },
  };
}

/**
 * MSW Server Lifecycle
 *
 * The server starts before all tests and closes after all tests.
 * Handlers are reset after each test to ensure isolation.
 */
beforeAll(() => {
  // Start MSW server
  server.listen({
    // Only warn about unhandled requests to our API routes
    // Bypass other requests (like asset loading) to prevent ECONNREFUSED errors
    onUnhandledFrame({ frame, defaults }) {
      // Only warn about API requests we should be handling
      if (frame.protocol === 'http' && frame.data.request.url.includes('/api/')) {
        defaults.warn();
      }
      // Silently bypass everything else (assets, etc.)
    },
  });
});

afterEach(() => {
  // Reset MSW handlers to defaults (removes test-specific overrides)
  server.resetHandlers();

  // Reset any stateful mock data
  resetRulerState();
  resetMimirAlertmanagerState();
  resetVanillaAlertmanagerState();
  resetGrafanaRuntimeMocks();
});

afterAll(() => {
  // Clean up MSW server
  server.close();
});

// Set up Grafana runtime mocks (config.datasources, getDataSourceSrv, etc.)
setupGrafanaRuntimeMocks();

// Grafana's own BackendSrv is not published, so install a fetch-backed one that MSW can intercept.
setupMockBackendSrv();
