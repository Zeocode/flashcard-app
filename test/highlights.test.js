import test from 'node:test';
import assert from 'node:assert/strict';
import { highlightRanges, sameHighlight, selectionFromRange, updateSelectionPreview } from '../src/highlights.js';

test('match and remove only the chosen occurrence, including legacy highlights', () => {
  const text = 'word word word';
  assert.deepEqual(highlightRanges(text, [{ text: 'word' }, { text: 'word', start: 10 }]), [
    { start: 0, end: 4 }, { start: 10, end: 14 },
  ]);
  assert.equal(sameHighlight({ text: 'word' }, { text: 'word', start: 0 }, text), true);
  assert.equal(sameHighlight({ text: 'word' }, { text: 'word', start: 5 }, text), false);
  assert.equal(sameHighlight({ text: 'word', start: 10 }, { text: 'word', start: 5 }, text), false);
  assert.deepEqual(highlightRanges(text, [{ text: 'word', start: 1 }]), []);
});

test('selection offsets include preceding text and exclude trimmed whitespace', () => {
  const start = {};
  const end = {};
  const root = { contains: (node) => node === start || node === end };
  const range = {
    startContainer: start, endContainer: end, startOffset: 3,
    cloneContents: () => ({ textContent: '  word  ' }),
    cloneRange: () => ({
      selectNodeContents: () => {},
      setEnd: () => {},
      cloneContents: () => ({ textContent: 'first ' }),
    }),
  };
  assert.deepEqual(selectionFromRange(root, range), { text: 'word', start: 8 });
  assert.equal(selectionFromRange({ contains: () => false }, range), null);
});

test('selection preview uses a cloned range and can be cleared', () => {
  const registry = new Map();
  class FakeHighlight {
    constructor(range) { this.range = range; }
  }
  const cloned = {};
  const range = { cloneRange: () => cloned };
  updateSelectionPreview(registry, FakeHighlight, range);
  assert.equal(registry.get('card-selection-preview').range, cloned);
  updateSelectionPreview(registry, FakeHighlight, null);
  assert.equal(registry.has('card-selection-preview'), false);
  assert.doesNotThrow(() => updateSelectionPreview(undefined, undefined, range));
});
