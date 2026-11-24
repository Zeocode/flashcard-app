import test from 'node:test';
import assert from 'node:assert/strict';
import { bookmarkEntries, readBookmarkSource, restoreBookmarks, writeBookmarkSource } from '../src/bookmark-source.js';
import { parseCards } from '../src/parser.js';

test('bookmark tags round-trip across all source formats', () => {
  for (const [mode, format, source] of [
    ['notes', 'text', 'First\nBody\n\n\nSecond\nOther'],
    ['notes', 'markdown', '# First\nBody\n## Second\nOther'],
    ['qna', 'text', 'First?\nBody\nSecond?\nOther'],
  ]) {
    const cards = parseCards(mode, source, format).cards;
    const tagged = writeBookmarkSource(source, bookmarkEntries(cards, [cards[1].id])).content;
    const restored = readBookmarkSource(tagged);
    assert.equal(restored.content, source);
    assert.deepEqual(restoreBookmarks(parseCards(mode, restored.content, format).cards, restored.entries), ['card-1']);
    assert.equal(writeBookmarkSource(tagged, []).content.match(/flashcards-bookmarks/g).length, 1);
  }
});

test('duplicate cards and shuffled deck preserve the bookmarked occurrence', () => {
  const cards = parseCards('notes', 'Same\nBody\n\n\nSame\nBody').cards;
  const entries = bookmarkEntries([cards[1], cards[0]], ['card-1']);
  assert.deepEqual(restoreBookmarks(cards, entries), ['card-1']);
});

test('tag preserves Markdown comment safety and reports malformed metadata', () => {
  const cards = [{ id: 'card-0', front: 'a --> b', back: 'answer' }];
  const tagged = writeBookmarkSource('# a --> b\nanswer', bookmarkEntries(cards, ['card-0'])).content;
  assert.equal(tagged.split('\n')[0].match(/-->/g).length, 1);
  assert.equal(readBookmarkSource(tagged).entries[0].front, 'a --> b');
  const invalid = '<!-- flashcards-bookmarks:v1 invalid -->\nsource';
  assert.ok(readBookmarkSource(invalid).error);
  assert.ok(writeBookmarkSource(invalid, []).error);
});
