import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SCENES } from './scenes';
import {
  computeCameraCrop,
  easeInOutCubic,
  formatTimecode,
  getSceneBounds,
  getTotalDuration,
  reorderScenes,
  resolveFrameAtTime,
  updateSceneById,
  wrapSubtitleLines,
} from './timeline';

test('getTotalDuration matches sum of default scene durations', () => {
  const total = getTotalDuration(DEFAULT_SCENES);
  assert.equal(total, 56);
});

test('getSceneBounds computes contiguous non-overlapping segments', () => {
  const bounds = getSceneBounds(DEFAULT_SCENES);
  assert.equal(bounds.length, DEFAULT_SCENES.length);
  assert.equal(bounds[0].startSec, 0);
  for (let i = 1; i < bounds.length; i++) {
    assert.equal(bounds[i].startSec, bounds[i - 1].endSec);
  }
  assert.equal(bounds[bounds.length - 1].endSec, getTotalDuration(DEFAULT_SCENES));
});

test('resolveFrameAtTime resolves opening title card and crossfade transitions', () => {
  const opening = resolveFrameAtTime(DEFAULT_SCENES, 2.0);
  assert.equal(opening.sceneIndex, 0);
  assert.equal(opening.titleCardAlpha, 1);
  assert.equal(opening.fadeFromBlack, 0);
  assert.equal(opening.crossfadeAlpha, 0);

  const crossfade = resolveFrameAtTime(DEFAULT_SCENES, 8.6);
  assert.equal(crossfade.sceneIndex, 0);
  assert.ok(crossfade.nextScene !== null);
  assert.ok(crossfade.crossfadeAlpha > 0 && crossfade.crossfadeAlpha < 1);

  const end = resolveFrameAtTime(DEFAULT_SCENES, 999);
  assert.equal(end.sceneIndex, DEFAULT_SCENES.length - 1);
  assert.equal(end.fadeToBlack, 1);
  assert.equal(end.crossfadeAlpha, 0);
});

test('computeCameraCrop stays strictly within source image bounds', () => {
  const crop = computeCameraCrop(
    1920,
    1080,
    1280,
    720,
    { startScale: 1.08, endScale: 1.24, startX: -1, endX: 1, startY: -1, endY: 1 },
    0.5
  );
  assert.ok(crop.sx >= 0 && crop.sy >= 0);
  assert.ok(crop.sx + crop.sw <= 1920.001);
  assert.ok(crop.sy + crop.sh <= 1080.001);
  assert.ok(crop.sw < 1920);
});

test('easeInOutCubic respects boundaries and midpoint', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(0.5), 0.5);
});

test('formatTimecode formats seconds as MM:SS', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(9.9), '00:09');
  assert.equal(formatTimecode(56), '00:56');
  assert.equal(formatTimecode(125), '02:05');
  assert.equal(formatTimecode(-4), '00:00');
});

test('wrapSubtitleLines splits long text without orphan single-word second lines', () => {
  const shortLines = wrapSubtitleLines('Magandang umaga sa bayan.', 58);
  assert.deepEqual(shortLines, ['Magandang umaga sa bayan.']);

  const wrapped = wrapSubtitleLines(
    'No light is meant to be kept alone when neighbors gather beneath the lanterns.',
    48
  );
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[1].split(' ').length >= 2);
});

test('updateSceneById clamps duration and leaves other scenes untouched', () => {
  const updated = updateSceneById(DEFAULT_SCENES, 'balete-dusk', {
    subtitleEn: 'Custom subtitle line',
    durationSec: 30,
  });
  const target = updated.find((s) => s.id === 'balete-dusk')!;
  assert.equal(target.subtitleEn, 'Custom subtitle line');
  assert.equal(target.durationSec, 20);
  assert.equal(DEFAULT_SCENES.find((s) => s.id === 'balete-dusk')!.durationSec, 9.5);
});

test('reorderScenes moves item immutably and renumbers chapters', () => {
  const reordered = reorderScenes(DEFAULT_SCENES, 0, 2);
  assert.equal(reordered[2].id, DEFAULT_SCENES[0].id);
  assert.deepEqual(
    reordered.map((s) => s.chapter),
    [1, 2, 3, 4, 5, 6]
  );
  assert.equal(DEFAULT_SCENES[0].id, 'barrio-dawn');
});
