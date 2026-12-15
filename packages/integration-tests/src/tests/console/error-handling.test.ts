import { appendPath } from '@silverhand/essentials';
import { type Frame } from 'puppeteer';

import ExpectConsole from '#src/ui-helpers/expect-console.js';
import { devFeatureTest } from '#src/utils.js';

describe('error handling', () => {
  devFeatureTest.it('should handle dynamic import errors', async () => {
    const expectConsole = new ExpectConsole(await browser.newPage());
    const { page } = expectConsole;
    const path = appendPath(expectConsole.options.endpoint, 'console/__internal__/import-error');
    const documentLoads: string[] = [];

    page.on('request', (request) => {
      if (
        request.resourceType() === 'document' &&
        request.method() === 'GET' &&
        request.url() === path.href
      ) {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect document requests observed by the page listener
        documentLoads.push(request.url());
      }
    });

    const navigations: string[] = [];
    const reloaded = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        page.off('framenavigated', onFrameNavigated);
        reject(new Error('Timed out waiting for page reload after dynamic import error'));
      }, 15_000);

      const onFrameNavigated = (frame: Frame) => {
        if (frame === page.mainFrame() && frame.url() === path.href) {
          // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- count main-frame navigations observed by the listener
          navigations.push(frame.url());
          if (navigations.length >= 2) {
            page.off('framenavigated', onFrameNavigated);
            page.once('load', () => {
              clearTimeout(timer);
              resolve();
            });
          }
        }
      };

      page.on('framenavigated', onFrameNavigated);
      page.once('close', () => {
        clearTimeout(timer);
      });
    });

    try {
      await Promise.all([page.goto(path.href), reloaded]);

      // Show the error message
      await Promise.all([
        expectConsole.toMatchElement('label', {
          text: 'Oops! Something went wrong.',
        }),
        expectConsole.toMatchElement('span', {
          text: 'Failed to fetch dynamically imported module',
        }),
        expectConsole.toMatchElement('button', {
          text: 'Try again',
        }),
      ]);

      // Reloaded once
      expect(documentLoads).toHaveLength(2);
    } finally {
      await page.close();
    }
  });
});
