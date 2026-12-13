import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import declaration, { resolveFrontendConfiguration, prepareFrontendSources } from '../../../tools/module.mjs';
import { frontendUtilityOptions } from '../../../tools/configuration.mjs';
import { withFrontend } from '../../../tools/next.mjs';
import { registerFrontendSources } from '../../../tools/registration.mjs';
await registerFrontendSources();
const { starterFrontend } = await import('../../../tools/visual/starter.ts');

test('module declares only its own section and no browser ENV', async () => {
    assert.equal(declaration.id, 'delbaFrontend');
    assert.equal(declaration.command, 'frontend');
    assert.deepEqual(declaration.requires, []);
    assert.deepEqual(declaration.configuration.public, []);
    const settings = starterFrontend;
    const result = await resolveFrontendConfiguration(settings, { PRIVATE_VALUE: 'secret' }, {
        operation: 'build', environment: 'local',
    });
    assert.notEqual(result.settings, settings);
    assert.deepEqual(result.settings, settings);
    assert.deepEqual(result.environment, {});
    assert.deepEqual(result.public, {});
});

test('owner resolves omitted and nested motion/scrollbar settings without modifying author values', async () => {
    const { motion, scrollbar, ...theme } = starterFrontend;
    const minimal = await resolveFrontendConfiguration(theme);
    assert.deepEqual(minimal.settings.motion, motion);
    assert.deepEqual(minimal.settings.scrollbar, scrollbar);

    const settings = Object.freeze({
        ...theme,
        motion: Object.freeze({
            timing: Object.freeze({ fast: 0, later: 1.2 }),
            defaults: Object.freeze({ carousel: Object.freeze({ duration: 'later' }) }),
            inView: Object.freeze({ threshold: 0.4 }),
            scroll: Object.freeze({ offset: 0 }),
        }),
        scrollbar: Object.freeze({ width: 0, autoHide: false }),
    });
    const first = await resolveFrontendConfiguration(settings);
    const second = await resolveFrontendConfiguration(settings);
    assert.equal(first.settings.motion.timing.fast, 0);
    assert.equal(first.settings.motion.timing.normal, motion.timing.normal);
    assert.equal(first.settings.motion.defaults.carousel.duration, 'later');
    assert.equal(first.settings.motion.defaults.carousel.dragThreshold, motion.defaults.carousel.dragThreshold);
    assert.deepEqual(first.settings.motion.inView, { rootMargin: '0px', threshold: 0.4 });
    assert.equal(first.settings.scrollbar.width, 0);
    assert.equal(first.settings.scrollbar.autoHide, false);
    assert.equal(first.settings.scrollbar.color, scrollbar.color);
    assert.notEqual(first.settings.motion.defaults.carousel, settings.motion.defaults.carousel);
    assert.deepEqual(first, second);

    const next = await withFrontend({}, { settings })('phase-production-server', {});
    assert.ok(next.transpilePackages.includes('@delba/frontend'));
});

test('owner rejects malformed override groups and unknown keys before generation', async () => {
    const { motion, scrollbar, ...theme } = starterFrontend;
    for (const [invalid, expected] of [
        [{ motion: { defaults: { reveal: { durration: 2 } } } }, /motion.defaults.reveal.durration/],
        [{ motion: { inView: { threshhold: 0.3 } } }, /motion.inView.threshhold/],
        [{ motion: { timing: [] } }, /motion.timing must be an object/],
        [{ motion: { visibility: null } }, /motion.visibility must be an object/],
        [{ motion: { scroll: { minDuration: 2 } } }, /motion.scroll.minDuration/],
        [{ scrollbar: { widths: 4 } }, /scrollbar.widths/],
        [{ responsive: { ...theme.responsive, mobilee: {} } }, /responsive.mobilee/],
    ]) await assert.rejects(resolveFrontendConfiguration({ ...theme, ...invalid }), expected);
});

test('own schema rejects legacy fields and malformed own values', async () => {
    for (const field of ['root', 'scan', 'seeds', 'rules', 'componentAnatomy', 'themeDefaults',
        'testConcurrency', 'checkConcurrency', 'testConditions', 'profile']) {
        await assert.rejects(resolveFrontendConfiguration({ ...starterFrontend, [field]: {} }), /unsupported/);
    }
    for (const settings of [null, [], { theme: { sources: [] } },
        { theme: { sources: ['theme'], padding: { broken: [1, 2, 3] } } },
        { theme: { sources: ['theme'], scan: [] } }, { scale: { mobile: 0 } },
        { skins: { fills: {}, texts: {}, lines: { invalid: ['wide', 'red'] } } }]) {
        await assert.rejects(resolveFrontendConfiguration(settings));
    }
});

test('generation uses the supplied root and padding without project discovery', async () => {
    const settings = starterFrontend;
    await resolveFrontendConfiguration(settings);
    const options = frontendUtilityOptions(path.resolve('/explicit-root'), settings);
    assert.deepEqual(options.seeds.p, Object.values(settings.geometry.padding));
    assert.deepEqual(options.typography, Object.keys(settings.typography));
    assert.deepEqual(options.responsive, settings.responsive);
    assert.equal(options.scan[0], 'src');
    const withTrailingSeparator = frontendUtilityOptions(path.resolve('/explicit-root') + path.sep, settings);
    assert.equal(withTrailingSeparator.authoredRoot, options.authoredRoot);
    assert.deepEqual(withTrailingSeparator.scan, options.scan);
    const owner = readFileSync(new URL('../../../tools/module.mjs', import.meta.url), 'utf8');
    assert.match(owner, /workerData: \{ root: context\.root, options: frontendUtilityOptions\(context\.root, context\.settings\) \}/);
    assert.doesNotMatch(owner, /loadProjectConfig|resolveConfigFile|delba\.config|readFileSync/);
});

test('native Next requires explicit settings and never accepts config paths', () => {
    assert.throws(() => withFrontend({}), /explicit Frontend settings/);
    assert.throws(() => withFrontend({}, { config: 'delba.config.ts' }), /Unsupported/);
    assert.throws(() => withFrontend({}, { settings: {}, config: 'delba.config.ts' }), /Unsupported/);
    assert.equal(typeof withFrontend({}, { settings: {} }), 'function');
});

test('native Next keeps the server sanitizer external while preserving caller packages', async () => {
    const configure = withFrontend({
        serverExternalPackages: ['pg'],
        transpilePackages: ['project-widget'],
    }, { settings: starterFrontend });
    const config = await configure('phase-production-server', {});
    assert.deepEqual(config.serverExternalPackages, ['pg', 'isomorphic-dompurify']);
    assert.deepEqual(config.transpilePackages, ['project-widget', '@delba/frontend']);
});

test('native Next respects explicit sanitizer transpilation and optimized imports', async () => {
    for (const caller of [
        { transpilePackages: ['isomorphic-dompurify'] },
        { experimental: { optimizePackageImports: ['isomorphic-dompurify'] } },
    ]) {
        const config = await withFrontend(caller, { settings: starterFrontend })('phase-production-server', {});
        assert.deepEqual(config.serverExternalPackages, []);
        if (caller.transpilePackages)
            assert.ok(config.transpilePackages.includes('isomorphic-dompurify'));
        if (caller.experimental)
            assert.deepEqual(config.experimental, caller.experimental);
    }
});

test('native Next aliases each app projection relative to the app inside a shared workspace', async () => {
    const workspace = path.resolve('/shared-workspace');
    for (const app of ['site', 'cms']) {
        const root = path.join(workspace, app);
        const config = await withFrontend({ turbopack: { root: workspace } }, {
            settings: starterFrontend, root,
        })('phase-production-server', {});
        assert.equal(config.turbopack.root, workspace);
        assert.equal(config.turbopack.resolveAlias['#frontend-generated/theme.generated'],
            './.delba/frontend/theme.generated.ts');
        const webpack = config.webpack({}, {});
        assert.equal(webpack.resolve.alias['#frontend-generated/theme.generated$'],
            path.join(root, '.delba/frontend/theme.generated.ts'));
    }
});

test('author config and source generators load before any runtime projection exists', async t => {
    const source = `
        import { registerHooks } from 'node:module';
        import { parentPort, workerData } from 'node:worker_threads';
        const { registerFrontendSources } = await import(workerData.registration);
        await registerFrontendSources();
        registerHooks({ resolve(specifier, context, nextResolve) {
            if (specifier.startsWith('#frontend-generated/')) throw new Error('Author graph requested runtime projection: ' + specifier);
            return nextResolve(specifier, context);
        } });
        const config = await import(workerData.config);
        const navigation = await import(workerData.navigation);
        const validator = await import(workerData.validator);
        parentPort.postMessage(Boolean(config.defaultMotion && config.motionEasing && navigation.frontend.navigation.define && validator.validateFrontend));
    `;
    const worker = new Worker(new URL('data:text/javascript,' + encodeURIComponent(source)), {
        execArgv: [],
        workerData: {
            registration: new URL('../../../tools/registration.mjs', import.meta.url).href,
            config: new URL('../../../tools/config.ts', import.meta.url).href,
            navigation: new URL('../../../src/navigation.ts', import.meta.url).href,
            validator: new URL('../../../tools/visual/validate.ts', import.meta.url).href,
        },
    });
    t.after(() => worker.terminate());
    const loaded = await new Promise((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.once('exit', code => { if (code) reject(new Error('Author graph worker exited ' + code)); });
    });
    assert.equal(loaded, true);
});

test('generator imports do not require their own generated runtime config', () => {
    const motion = readFileSync(new URL('../../../tools/motion.ts', import.meta.url), 'utf8');
    const scrollbar = readFileSync(new URL('../../../tools/scrollbar.ts', import.meta.url), 'utf8');
    assert.match(motion, /base\/motion-timing/);
    assert.doesNotMatch(motion, /from ['"].*base\/timing['"]/);
    assert.match(scrollbar, /import type \{ ScrollbarOptions \}/);
    assert.doesNotMatch(scrollbar, /import \{ scrollbarProps/);
    const timingNames = readFileSync(new URL('../../../src/core/base/motion-timing.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(timingNames, /motion-config/);
});

test('source preparation coalesces in-flight work and never discovers project config', async t => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'frontend-source-prepare-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(path.join(root, 'delba.config.ts'), 'throw new Error("Project configuration must not be imported");');
    const context = { root, settings: starterFrontend };
    const first = prepareFrontendSources(context);
    const concurrent = prepareFrontendSources(context);
    assert.equal(first, concurrent);
    assert.equal(await first, true);
    const repeated = prepareFrontendSources(context);
    assert.notEqual(repeated, first);
    assert.equal(await repeated, true);
});

test('partial and full author settings produce identical owned source projections', async t => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'frontend-settings-parity-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const files = ['_motion.scss', 'motion-config.ts', '_scrollbar-policy.scss', 'scrollbar-config.ts'];
    const readOutputs = () => files.map(file => readFileSync(path.join(root, '.delba/frontend', file), 'utf8'));
    const { motion, scrollbar, ...theme } = starterFrontend;
    const full = {
        ...theme,
        motion: {
            ...motion,
            timing: { ...motion.timing, fast: 0.13 },
            defaults: { ...motion.defaults, pageTransition: { ...motion.defaults.pageTransition, duration: 0.13 } },
        },
        scrollbar: { ...scrollbar, width: 3 },
    };
    await prepareFrontendSources({ root, settings: full });
    const baseline = readOutputs();
    await prepareFrontendSources({
        root,
        settings: {
            ...theme,
            motion: { timing: { fast: 0.13 }, defaults: { pageTransition: { duration: 0.13 } } },
            scrollbar: { width: 3 },
        },
    });
    assert.deepEqual(readOutputs(), baseline);
});

test('Frontend module exposes quality checks without a formatter action', () => {
    assert.equal(Object.hasOwn(declaration.actions, 'format'), false);
    assert.equal(typeof declaration.actions.check, 'function');
    assert.equal(typeof declaration.actions.test, 'function');
    const types = readFileSync(new URL('../../../tools/module.d.mts', import.meta.url), 'utf8');
    assert.doesNotMatch(types, /formatFrontend|format:/);
});
