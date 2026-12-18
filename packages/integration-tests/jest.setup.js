import { createRequire } from 'node:module';

import dotenv from 'dotenv';
import { setDefaultOptions } from 'expect-puppeteer';

const { jest } = import.meta;

dotenv.config();

// Both API and UI fixtures load bundled Slonik dependencies that require Node built-ins.
// See https://github.com/evanw/esbuild/issues/1921
// eslint-disable-next-line @silverhand/fp/no-mutation -- Provide require in Jest's ESM environment.
globalThis.require = createRequire(import.meta.url);

// eslint-disable-next-line @silverhand/fp/no-mutation -- Restore Jest's global fail helper.
global.fail = (message) => {
  throw new Error(message);
};

// GitHub Actions default runners need more time for UI tests
jest.setTimeout(60_000);
setDefaultOptions({ timeout: 5000 });
