import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CAST, DEFAULT_SKIT_SCENES } from './skitData';
import {
  formatTimecode,
  getSceneBounds,
  getTotalDuration,
  interpolateCast,
  resolveCartoonFrame,
  updateLineText,
} from './skitTimeline';

test('getTotalDuration sums all 7 cartoon comedy scenes accurately', () => {
  const total = getTotalDuration(DEFAULT_SKIT_SCENES);
  assert.ok(Math.abs(total - 29.5) < 0.001);
});

test('getSceneBounds creates contiguous segments', () => {
  const bounds = getSceneBounds(DEFAULT_SKIT_SCENES);
  assert.equal(bounds.length, 7);
  assert.equal(bounds[0].startSec, 0);
  for (let i = 1; i < bounds.length; i++) {
    assert.equal(bounds[i].startSec, bounds[i - 1].endSec);
  }
});

test('interpolateCast replaces hero, spouse, and spirit placeholders', () => {
  const out = interpolateCast('{hero} met {spirit} before {spouse} shouted!', {
    hero: 'Cardo',
    spouse: 'Marites',
    spirit: 'Engkantada',
  });
  assert.equal(out, 'Cardo met Engkantada before Marites shouted!');
});

test('resolveCartoonFrame triggers word sync and twist screen shake', () => {
  const storeFrame = resolveCartoonFrame(DEFAULT_SKIT_SCENES, 1.0, DEFAULT_CAST);
  assert.equal(storeFrame.scene.id, 'store');
  assert.ok(storeFrame.isSpeaking);
  assert.ok(storeFrame.activeWordIndex >= 0);

  const bounds = getSceneBounds(DEFAULT_SKIT_SCENES);
  const twistStart = bounds.find((b) => b.id === 'reality_twist')!.startSec;
  const twistFrame = resolveCartoonFrame(DEFAULT_SKIT_SCENES, twistStart + 0.08, DEFAULT_CAST);
  assert.equal(twistFrame.scene.id, 'reality_twist');
  assert.ok(twistFrame.shakeIntensity > 10);
  assert.ok(twistFrame.flashAlpha > 0.3);
});

test('updateLineText modifies only the matching line immutably', () => {
  const next = updateLineText(DEFAULT_SKIT_SCENES, 'l-twist-1', 'Hoy {hero}!!');
  const changed = next.find((s) => s.id === 'reality_twist')!.lines[0].textTl;
  assert.equal(changed, 'Hoy {hero}!!');
  assert.equal(
    DEFAULT_SKIT_SCENES.find((s) => s.id === 'reality_twist')!.lines[0].textTl,
    '{hero}!!'
  );
});

test('formatTimecode renders MM:SS cleanly', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(29.5), '00:29');
  assert.equal(formatTimecode(75), '01:15');
});
