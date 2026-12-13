import type { FrontendConfig, FrontendSettings } from '@delba/frontend/config';
import { withFrontend } from '@delba/frontend/next';
import { prepareFrontend, resolveFrontendConfiguration } from '@delba/frontend/module';
import { prepareNextEnvironment } from '@delba/frontend/next-env';

import { starterFrontend as settings } from '../../../tools/visual/starter';
void withFrontend({}, { settings });
void prepareFrontend({ root: '/project', settings, env: {} });
void resolveFrontendConfiguration(settings, {}, { operation: 'build', environment: 'test' });
void prepareNextEnvironment({ DELBA_PUBLIC_ENV: '{}' });
const overrides = {
    ...settings,
    motion: { defaults: { carousel: { duration: 0.12 } }, inView: { threshold: 0.5 } },
    scrollbar: { autoHide: false },
} satisfies FrontendSettings;
void withFrontend({}, { settings: overrides });
void prepareFrontend({ root: '/project', settings: overrides });
void resolveFrontendConfiguration(overrides).then(result => {
    const complete: FrontendConfig = result.settings;
    const distance: number = complete.motion.defaults.pageTransition.distance;
    const rootMargin = complete.motion.inView.rootMargin;
    const width: number = complete.scrollbar.width;
    void [distance, rootMargin, width];
});
// @ts-expect-error Closed motion override groups reject typo keys.
const typo = { ...settings, motion: { inView: { threshhold: 0 } } } satisfies FrontendSettings;
void typo;
// @ts-expect-error Explicit Frontend settings are mandatory.
void withFrontend({});
// @ts-expect-error Legacy config paths are unsupported.
void withFrontend({}, { config: 'delba.config.ts' });
// @ts-expect-error Technical scan settings belong to generation policy.
const legacy: FrontendConfig = { scan: ['src'] };
void legacy;
