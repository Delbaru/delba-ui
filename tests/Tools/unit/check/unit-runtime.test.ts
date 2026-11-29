import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

test('unit runtime retains real stylesheet classes without CSS injection', async () => {
  const stylesheet = await import('../../../../src/components/Button/Button.module.scss');
  assert.equal(stylesheet.default.Button, 'Button');
  assert.equal(Object.hasOwn(stylesheet.default, 'components'), false);
  assert.equal(Object.isFrozen(stylesheet.default), true);
});

test('unit runtime still rejects a missing stylesheet instead of hiding a broken import', async () => {
  await assert.rejects(import(new URL('./missing.module.scss', import.meta.url).href), /Cannot find|ENOENT|ERR_MODULE_NOT_FOUND/);
});


test('CommonJS SSR probes use the same stylesheet class contract', async () => {
  const require = createRequire(import.meta.url);
  const styles = require('../../../../src/components/Img/Img.module.scss');
  assert.deepEqual(styles, (await import('../../../../src/components/Img/Img.module.scss')).default);
  assert.equal(styles.Img, 'Img');
  assert.equal(Object.isFrozen(styles), true);
});
