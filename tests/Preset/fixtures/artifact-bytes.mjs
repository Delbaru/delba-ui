import { readFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

// Pass the exact generated or delivered artifacts; do not infer a CSS chunk
// from its filename. Compression is per file (as for independently served assets).
const paths = process.argv.slice(2);
if (!paths.length) throw new Error('Usage: node tests/Preset/fixtures/artifact-bytes.mjs <artifact> [artifact ...]');
const files = paths.map(path => {
    const data = readFileSync(path);
    return {
        path,
        sha256: createHash('sha256').update(data).digest('hex'),
        raw: data.length,
        gzip: gzipSync(data, { level: 6 }).length,
        brotli: brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    };
});
console.log(JSON.stringify({
    node: process.version, gzipLevel: 6, brotliQuality: 11,
    files,
    total: files.reduce((total, file) => ({
        raw: total.raw + file.raw, gzip: total.gzip + file.gzip, brotli: total.brotli + file.brotli,
    }), { raw: 0, gzip: 0, brotli: 0 }),
}, null, 2));
