import { register, createRequire } from 'node:module';
import { accessSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { stylesheet } from './unit-styles.mjs';
import { registerFrontendRuntime } from '../generated.mjs';

registerFrontendRuntime(fileURLToPath(new URL('../../', import.meta.url)));

// Unit and SSR tests load components through the stylesheet stub.
register('./unit-styles.mjs', import.meta.url);

// Existing SSR probes intentionally use createRequire. Keep their stylesheet handling identical.
const unitRequire = createRequire(import.meta.url);
for (const extension of ['.scss', '.css']) {
  unitRequire.extensions[extension] = (module, filename) => {
    module.exports = stylesheet(filename);
  };
}

unitRequire.extensions['.svg'] = (module, filename) => {
  accessSync(filename);
  module.exports = pathToFileURL(filename).href;
};
