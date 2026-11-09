import * as swc from '@swc/core';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

import { getProductionSwcOptions } from './rspack.config.ts';

/**
 * Compile test code with the exact swc options the production bundle uses, instead of letting
 * Vite hand it to esbuild.
 *
 * The reason is that swc and esbuild don't compile down to older browsers the same way, so a test
 * that passes can still be broken once it's bundled. Named capture groups in a regex are the
 * example we hit: esbuild leaves them for the browser to handle, while swc emulates them, and the
 * emulation is what made every duration look invalid when saving a route (#216). The unit tests
 * for that code already existed and passed the whole time. Running them through swc means a bug
 * like that fails a test instead of only showing up in a build.
 *
 * The options come from `rspack.config.ts` rather than being written out here, so the tests get
 * the same browser-list target, JSX output and helpers as the bundle, and keep getting them when
 * the scaffold changes. The swc version is the one difference left: rspack has its own copy built
 * in, and the tests use `@swc/core`.
 *
 * To check this is actually doing something, temporarily put `chrome 60` in `.browserslistrc` and
 * compile `packages/rules/src/utils/duration.ts` with these options: the output should switch to
 * swc's `_wrap_reg_exp` helper for the named capture groups. (The tests themselves still pass when
 * you do this. The swc version we use now emulates those groups correctly, so they no longer
 * show the #216 bug.)
 *
 * It has to replace Vite's own transform rather than run after it (hence `enforce: 'pre'` and no
 * `@vitejs/plugin-react`). Compiling twice loses track of which line came from where, which
 * quietly throws off the coverage numbers.
 */
const swcBuildTarget = async (): Promise<Plugin> => {
  // `rspackExperiments` and `detectSyntax` are rspack's own additions; `@swc/core` doesn't know them.
  const { jsc, env } = await getProductionSwcOptions();

  return {
    name: 'swc-build-target',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('node_modules') || !/\.[jt]sx?($|\?)/.test(id)) {
        return null;
      }

      const output = swc.transformSync(code, { filename: id, sourceMaps: true, jsc, env });

      return { code: output.code, map: output.map ? JSON.parse(output.map) : null };
    },
  };
};

export default defineConfig({
  plugins: [swcBuildTarget()],
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: ['./vitest-setup.ts'],
    include: [
      'src/**/__tests__/**/*.{js,jsx,ts,tsx}',
      'src/**/*.{spec,test}.{js,jsx,ts,tsx}',
      'packages/**/*.{spec,test}.{js,jsx,ts,tsx}',
    ],
    exclude: [
      'tests/**/*.spec.ts', // Exclude Playwright E2E tests
      '**/node_modules/**',
      '**/.git/**',
    ],
    pool: 'threads',
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{js,jsx,ts,tsx}', 'packages/**/*.{js,jsx,ts,tsx}'],
      exclude: [
        'src/module.tsx', // Plugin entry point
        'src/types/**', // Type definitions
        'src/locales/**', // Translation files
        'src/**/*.stories.{js,jsx,ts,tsx}', // Storybook files
        'src/**/*.constants.ts', // Constants files
        '**/node_modules/**',
        '**/.git/**',
      ],
    },
  },
  ssr: {
    // Don't externalize these packages in SSR context (test environment)
    // This handles ESM-only packages that need to be transformed by Vitest
    noExternal: [/@grafana\/.*/, /rxjs/],
  },
});
