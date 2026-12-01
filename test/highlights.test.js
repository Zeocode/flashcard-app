import test from 'node:test';
import assert from 'node:assert/strict';
import { highlightRanges, sameHighlight, selectionFromRange } from '../src/highlights.js';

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
