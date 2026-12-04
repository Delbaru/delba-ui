import { pathToFileURL } from 'node:url';
import { prepareNextEnvironment } from './next-env.mjs';
import { registerFrontendRuntime } from './generated.mjs';
import { registerFrontendSources } from './registration.mjs';

await registerFrontendSources();
registerFrontendRuntime(process.env.DELBA_FRONTEND_ROOT ?? process.cwd());
prepareNextEnvironment();
process.on('disconnect', () => process.exit(0));
const [, , entry, ...args] = process.argv;
process.argv = [process.execPath, entry, ...args];
await import(pathToFileURL(entry).href);
