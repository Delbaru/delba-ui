import { access } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

/** Stub scoping, while keeping the stylesheet's actual local class names. */
export function stylesheet(filename) {
  const source = readFileSync(filename, 'utf8');
  if (!/\.module\.(?:scss|css)$/.test(filename)) return Object.freeze({});
  const css = filename.endsWith('.scss') && source.includes('.#{')
    ? require('sass').compile(filename, { loadPaths: [fileURLToPath(new URL('../../.delba/', import.meta.url)), fileURLToPath(new URL('../sass/', import.meta.url))] }).css
    : source;
  const local = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/[^\n]*$/gm, '')
    .replace(/@(?:use|forward|layer)\s+[^{;\n]+/g, '')
    .replace(/:global\([^)]*\)/g, '');
  const names = [...local.matchAll(/\.([a-zA-Z_-][\w-]*)/g)].map(match => match[1]);
  return Object.freeze(Object.fromEntries(names.map(name => [name, name])));
}

export async function load(url, context, nextLoad) {
  if (new URL(url).pathname.endsWith('.svg')) {
    await access(fileURLToPath(url));
    return { format: 'module', source: 'export default ' + JSON.stringify(url) + ';', shortCircuit: true };
  }
  if (!/\.(?:scss|css)$/.test(new URL(url).pathname)) return nextLoad(url, context);
  const classes = stylesheet(fileURLToPath(url));
  return { format: 'module', source: 'export default Object.freeze(' + JSON.stringify(classes) + ');', shortCircuit: true };
}
