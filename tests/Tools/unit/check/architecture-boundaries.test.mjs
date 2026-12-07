import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkImportBoundaries, checkTestPlacement, importBoundaryViolation } from '@delba/eslint';

test('Avatar exposes only its exact lightweight presentation contract, preserving private and server boundaries', () => {
    const consumer = '/checkout/src/shared/ui/DAvatar/DAvatar.tsx';
    assert.equal(importBoundaryViolation(consumer, '@/crm/client/Avatar/Presentation'), null);
    for (const target of ['@/crm/client/Avatar/Presentation/private', '@/crm/client/Avatar/Read']) {
        assert.match(importBoundaryViolation(consumer, target), /private client implementation/);
    }
    assert.match(importBoundaryViolation(consumer, '@/crm/core/avatars/types'), /Server implementation/);
    assert.equal(importBoundaryViolation('/checkout/src/crm/client/Avatar/Presentation.ts', '@/crm/contracts/avatars'), null);
    assert.match(importBoundaryViolation('/checkout/src/crm/client/Avatar/Presentation.ts', '@/crm/core/avatars/avatar'), /Client runtime/);
});

test('FSD server index is public while client runtime cannot import it', () => {
    const consumer = '/checkout/src/views/Page/Page.tsx';
    for (const entry of ['@/widgets/Header/index.server', '@/widgets/Header/index.server.ts']) {
        assert.equal(importBoundaryViolation(consumer, entry), null);
        assert.match(importBoundaryViolation(consumer, entry, false, { client: true }), /Client runtime/);
        assert.equal(importBoundaryViolation(consumer, entry, true, { client: true }), null);
    }
    assert.match(importBoundaryViolation(consumer, '@/widgets/Header/private/server'), /private segment/);
});

test('Project presentation is a public lightweight door while private defaults and Core remain restricted', () => {
    const consumer = '/checkout/src/views/Projects/model/ProjectFilters.ts';
    for (const specifier of ['@/crm/client/Project/Presentation', '../../../crm/client/Project/Presentation.ts']) {
        assert.equal(importBoundaryViolation(consumer, specifier), null);
    }
    for (const specifier of ['@/crm/client/Project/Defaults', '@/crm/client/Project/Read', '@/crm/client/Project/Presentation/private']) {
        assert.match(importBoundaryViolation(consumer, specifier), /private client implementation/);
    }
    assert.match(importBoundaryViolation(consumer, '@/crm/core/projects'), /Server implementation/);
    assert.match(importBoundaryViolation('/checkout/src/crm/client/Project/Presentation.ts', '@/crm/core/projects'), /Client runtime/);
    assert.equal(importBoundaryViolation('/checkout/src/crm/client/Project/Presentation.ts', '@/crm/core/projects/shared/projectRow'), null);
});

test('server pages may issue snapshots through the exact request Resource door without exposing server internals to clients', () => {
    const page = '/checkout/src/app/(app)/projects/[id]/page.tsx';
    for (const target of ['@/crm/server/Resource', '@/crm/server/Resource/index.ts']) {
        assert.equal(importBoundaryViolation(page, target), null);
        assert.match(importBoundaryViolation(page, target, false, { client: true }), /Server implementation/);
        assert.match(importBoundaryViolation('/checkout/src/widgets/Project/Project.tsx', target), /Server implementation/);
    }
    for (const target of ['@/crm/server/Resource/RequestOs', '@/crm/server/main', '@/crm/core/db']) {
        assert.match(importBoundaryViolation(page, target), /Server implementation/);
    }
    assert.match(importBoundaryViolation('/checkout/src/app/(app)/projects/Widget.tsx', '@/crm/server/Resource'), /Server implementation/);
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delba-server-resource-page-'));
    try {
        put(root, 'src/app/projects/[id]/page.tsx', `import { createRequestOs } from '@/crm/server/Resource';`);
        put(root, 'src/app/client/page.tsx', `'use client';\nimport { createRequestOs } from '@/crm/server/Resource';`);
        const issues = checkImportBoundaries(root, { dirs: ['src'], mode: 'consumer' });
        assert.equal(issues.length, 1);
        assert.ok(issues[0].file.endsWith(path.join('client', 'page.tsx')));
        assert.match(issues[0].message, /Server implementation/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('the owning test action module may load exact metadata while runtime fixture guards stay enforced by the full source pass', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delba-test-action-metadata-'));
    try {
        put(root, 'src/module.ts', `import type { Context } from '../tests/metadata';
const target = () => import('../tests/metadata');
const native = () => import('../tests/metadata.ts');
const fixture = () => import('../tests/fixtures/example');
`);
        put(root, 'src/client.ts', `import type { Context } from '../tests/metadata';`);
        const issues = checkImportBoundaries(root, { dirs: ['src'], mode: 'consumer' });
        assert.equal(issues.length, 2);
        assert.ok(issues.every(issue => /Runtime source cannot import tests/.test(issue.message)));
        assert.ok(issues.some(issue => issue.file.endsWith('module.ts') && issue.line === 4));
        assert.ok(issues.some(issue => issue.file.endsWith('client.ts')));
        assert.match(importBoundaryViolation('/checkout/src/module.ts', '../tests/metadata', false, { client: true }), /Runtime source cannot/);
        assert.match(importBoundaryViolation('/checkout/src/module.ts', '../tests/metadata/private'), /Runtime source cannot/);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

function put(root, name, content = '') {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}

test('shared boundary analysis covers FSD, server, dynamic, fetch and runtime-to-test imports', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delba-eslint-boundaries-'));
    try {
        put(root, 'src/widgets/Chat/ui/Room.tsx', `import Inbox from '@/views/Inbox';
import server from '../../../crm/server/router';
import fixture from '../../../../tests/Domain/unit/view.test';
const lazy = import(moduleName);
const required = require(moduleName);
const alsoRequired = module.require(moduleName);
const explicit = module.require('../../../crm/server/router');
fetch('/api/messages');
const directFetch = window.fetch;
const computedFetch = globalThis['fetch'];
const loader = createRequire(import.meta.url);
export { value } from '../../../crm/gateway';
`);
        const issues = checkImportBoundaries(root, { dirs: ['src'], mode: 'consumer' });
        assert.ok(issues.some(issue => /never up/.test(issue.message)));
        assert.ok(issues.some(issue => /Server implementation/.test(issue.message)));
        assert.ok(issues.some(issue => /tests|fixtures/.test(issue.message)));
        assert.ok(issues.some(issue => /Dynamic import/.test(issue.message)));
        assert.ok(issues.some(issue => /require\(\)/.test(issue.message)));
        assert.equal(issues.filter(issue => /network requests/.test(issue.message)).length, 3);
        assert.ok(issues.length >= 11);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test('createRequire establishes a resolver without treating its base path as a loaded module', t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'frontend-require-factory-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    put(root, 'src/module.ts', `import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const configured = require(dynamicModule);
const explicit = require('./entry');
`);
    const issues = checkImportBoundaries(root, { dirs: ['src'], mode: 'consumer' });
    assert.equal(issues.length, 1);
    assert.equal(issues[0].line, 3);
    assert.match(issues[0].message, /require\(\).*static/);
});

test('shared placement analysis checks each owning checkout separately', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delba-eslint-placement-'));
    try {
        for (const name of [
            'src/Field/value.test.ts',
            'src/Field/types.type-test.ts',
            'examples/domain/tests/probe.test.mjs',
            'tests/Field/unit/value.test.ts',
            'tools/check/tests/example.spec.ts',
            'nested-kit/.git',
            'nested-kit/tests/Field/unit/value.test.ts',
            '.next-check/generated/example.test.js',
            'node_modules/example/index.test.js',
        ]) put(root, name);
        assert.deepEqual(checkTestPlacement(root), [
            'examples/domain/tests/probe.test.mjs',
            'src/Field/types.type-test.ts',
            'src/Field/value.test.ts',
            'tools/check/tests/example.spec.ts',
        ]);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
});
