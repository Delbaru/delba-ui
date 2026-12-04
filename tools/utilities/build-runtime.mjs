import { parentPort, workerData } from 'node:worker_threads';
import { registerFrontendRuntime } from '../generated.mjs';
import { registerFrontendSources } from '../registration.mjs';

await registerFrontendSources();
registerFrontendRuntime(workerData.root);
const { createUtilities } = await import('./generate.ts');
if (!createUtilities(workerData.root, workerData.options).build()) throw new Error('Frontend utility generation failed');
parentPort.postMessage('ready');
