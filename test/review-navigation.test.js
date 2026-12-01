import test from 'node:test';
import assert from 'node:assert/strict';
import { manualFlip, reviewStep } from '../src/review-navigation.js';

test('answer navigation visits both sides in either direction and stops at boundaries', () => {
  assert.equal(reviewStep(0, 2, false, true, -1), null);
  assert.deepEqual(reviewStep(0, 2, false, true, 1), { index: 0, flipped: true });
  assert.deepEqual(reviewStep(0, 2, true, true, 1), { index: 1, flipped: false });
  assert.deepEqual(reviewStep(1, 2, false, true, -1), { index: 0, flipped: true });
  assert.deepEqual(reviewStep(0, 2, true, true, -1), { index: 0, flipped: false });
  assert.deepEqual(reviewStep(1, 2, false, true, 1), { index: 1, flipped: true });
  assert.equal(reviewStep(1, 2, true, true, 1), null);
});

test('normal navigation skips answers and single-card decks expose their answer', () => {
  assert.deepEqual(reviewStep(0, 2, true, false, 1), { index: 1, flipped: false });
  assert.deepEqual(reviewStep(1, 2, true, false, -1), { index: 0, flipped: false });
  assert.equal(reviewStep(0, 1, false, false, 1), null);
  assert.deepEqual(reviewStep(0, 1, false, true, 1), { index: 0, flipped: true });
  assert.deepEqual(reviewStep(0, 1, true, true, -1), { index: 0, flipped: false });
});

test('manual flipping is disabled in answer navigation mode', () => {
  for (const flipped of [false, true]) {
    assert.equal(manualFlip(flipped, true), flipped);
    assert.equal(manualFlip(flipped, false), !flipped);
  }
  assert.deepEqual(reviewStep(0, 1, false, true, 1), { index: 0, flipped: true });
  assert.deepEqual(reviewStep(0, 1, true, true, -1), { index: 0, flipped: false });
});
