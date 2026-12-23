import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

/** Actual callable TSX exports from every source-backed package entry, including dedicated subpaths. */
export function publicComponents(root) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const entries = Object.entries(pkg.exports).flatMap(([entry, target]) => {
    const file = typeof target === 'string' ? target : target.default;
    return typeof file === 'string' && file.startsWith('./src/') && /\.tsx?$/.test(file) ? [{ entry, file: path.resolve(root, file) }] : [];
  });
  const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const program = ts.createProgram([...new Set([...parsed.fileNames, ...entries.map(({ file }) => file)])], parsed.options);
  const checker = program.getTypeChecker();
  const components = new Map();
  for (const { entry, file } of entries) {
    const source = program.getSourceFile(file);
    const symbol = source && checker.getSymbolAtLocation(source);
    if (!symbol) throw new Error(`Cannot resolve package entry ${entry}: ${file}`);
    for (const exported of checker.getExportsOfModule(symbol)) {
      const value = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      const declaration = value.valueDeclaration;
      if (!/^[A-Z]/.test(exported.name) || !declaration) continue;
      const calls = checker.getTypeOfSymbolAtLocation(value, declaration).getCallSignatures();
      if (!calls.length) continue;
      // Compound barrels attach parts to the callable root declared in TSX.
      const component = [declaration, ...calls.map(call => call.getDeclaration())]
        .map(node => node?.getSourceFile().fileName)
        .find(file => file?.endsWith('.tsx'));
      if (!component) continue;
      const existing = components.get(exported.name);
      if (existing) existing.entries.push(entry);
      else components.set(exported.name, { name: exported.name, source: component, entries: [entry] });
    }
  }
  return [...components.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function checkComponentCatalog(root) {
  const catalog = fs.readFileSync(path.join(root, 'docs/components.md'), 'utf8');
  const documented = new Set([...catalog.matchAll(/^\|[ \t]*([A-Z][A-Za-z0-9]*)[ \t]*\|/gm)].map(([, name]) => name));
  return publicComponents(root)
    .filter(({ name }) => !documented.has(name))
    .map(({ name, entries }) => `${name}: нет строки в docs/components.md (exports: ${entries.join(', ')}).`);
}
