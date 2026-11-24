import test from 'node:test';
import assert from 'node:assert/strict';
import { bookmarkEntries, readBookmarkSource, restoreBookmarks } from '../src/bookmark-source.js';
import { bookmarkFileName, readBookmarks, saveBookmarks } from '../src/bookmark-directory.js';
import { parseCards } from '../src/parser.js';

test('bookmark entries restore across all source formats', () => {
  for (const [mode, format, source] of [
    ['notes', 'text', 'First\nBody\n\n\nSecond\nOther'],
    ['notes', 'markdown', '# First\nBody\n## Second\nOther'],
    ['qna', 'text', 'First?\nBody\nSecond?\nOther'],
  ]) {
    const cards = parseCards(mode, source, format).cards;
    const entries = bookmarkEntries(cards, [cards[1].id]);
    assert.deepEqual(restoreBookmarks(parseCards(mode, source, format).cards, entries), ['card-1']);
  }
});

test('duplicate cards and shuffled deck preserve the bookmarked occurrence', () => {
  const cards = parseCards('notes', 'Same\nBody\n\n\nSame\nBody').cards;
  const entries = bookmarkEntries([cards[1], cards[0]], ['card-1']);
  assert.deepEqual(restoreBookmarks(cards, entries), ['card-1']);
});

test('legacy bookmark tags remain readable and invalid tags are reported', () => {
  const tagged = '<!-- flashcards-bookmarks:v1 [{"front":"First","back":"Body","occurrence":0}] -->\nFirst\nBody';
  assert.deepEqual(readBookmarkSource(tagged).entries, [{ front: 'First', back: 'Body', occurrence: 0 }]);
  assert.equal(readBookmarkSource(tagged).content, 'First\nBody');
  const invalid = '<!-- flashcards-bookmarks:v1 invalid -->\nsource';
  assert.ok(readBookmarkSource(invalid).error);
});

test('directory files are named safely and preserve unmatched bookmarks', async () => {
  const files = new Map();
  const directory = {
    async getFileHandle(name, options) {
      if (!files.has(name) && !options?.create) throw new DOMException('Missing', 'NotFoundError');
      return {
        async getFile() { return { text: async () => files.get(name) }; },
        async createWritable() {
          let text;
          return { async write(value) { text = value; }, async close() { files.set(name, text); }, async abort() {} };
        },
      };
    },
  };
  const heading = 'Topic / first?';
  const filename = await bookmarkFileName(heading);
  assert.ok(filename.startsWith('Topic _ first_'));
  assert.ok(filename.endsWith('.txt'));
  assert.notEqual(filename, await bookmarkFileName('Topic : first?'));
  assert.equal(await readBookmarks(directory, heading), null);
  const cards = parseCards('notes', 'First\nBody\n\n\nSecond\nOther').cards;
  const missing = { front: 'Removed', back: 'Old', occurrence: 0 };
  await saveBookmarks(directory, heading, cards, ['card-1'], [missing]);
  assert.deepEqual(await readBookmarks(directory, heading), [missing, ...bookmarkEntries(cards, ['card-1'])]);
  files.set(filename, 'not json');
  await assert.rejects(readBookmarks(directory, heading), /not valid JSON/);
});
