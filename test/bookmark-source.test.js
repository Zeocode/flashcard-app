import test from 'node:test';
import assert from 'node:assert/strict';
import { bookmarkEntries, highlightEntries, readBookmarkSource, restoreBookmarks, restoreHighlights, sourceOrder } from '../src/bookmark-source.js';
import { bookmarkFileName, readBookmarks, saveBookmarks } from '../src/bookmark-directory.js';
import { parseCards } from '../src/parser.js';
import { cardsForReview, emptyStatuses, restoreStatuses, toggleStatus } from '../src/card-status.js';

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

test('restricted Markdown segmentation restores saved card statuses', () => {
  const source = '# First\n### Detail\nBody\n## Second\n### More\nText';
  const cards = parseCards('notes', source, 'markdown', 'h1-h2').cards;
  const entries = {
    bookmarks: bookmarkEntries(cards, ['card-1']),
    starred: bookmarkEntries(cards, ['card-1']),
    notRequired: bookmarkEntries(cards, ['card-0']),
  };
  assert.deepEqual(restoreStatuses(parseCards('notes', source, 'markdown', 'h1-h2').cards, entries), {
    bookmarks: ['card-1'], starred: ['card-1'], notRequired: ['card-0'],
  });
  const levelThreeCards = parseCards('notes', source, 'markdown', 'h1-h3').cards;
  const levelThreeEntries = {
    bookmarks: bookmarkEntries(levelThreeCards, ['card-1']),
    starred: bookmarkEntries(levelThreeCards, ['card-1']),
    notRequired: bookmarkEntries(levelThreeCards, ['card-3']),
  };
  assert.deepEqual(restoreStatuses(parseCards('notes', source, 'markdown', 'h1-h3').cards, levelThreeEntries), {
    bookmarks: ['card-1'], starred: ['card-1'], notRequired: ['card-3'],
  });
});

test('duplicate cards and shuffled deck preserve the bookmarked occurrence', () => {
  const cards = parseCards('notes', 'Same\nBody\n\n\nSame\nBody').cards;
  const entries = bookmarkEntries([cards[1], cards[0]], ['card-1']);
  assert.deepEqual(restoreBookmarks(cards, entries), ['card-1']);
});

test('highlights restore by card occurrence and survive bookmark-file round trips', async () => {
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
  const cards = parseCards('notes', 'Same\nBody\n\n\nSame\nBody').cards;
  const selected = {
    'card-1': [{ side: 'back', text: 'important phrase', start: 0 }, { side: 'back', text: 'important phrase', start: 20 }],
  };
  const highlights = highlightEntries([cards[1], cards[0]], selected);
  assert.deepEqual(highlights, [{ front: 'Same', back: 'Body', occurrence: 1, highlights: selected['card-1'] }]);
  assert.deepEqual(restoreHighlights(cards, highlights), selected);

  const heading = 'Highlights';
  const saved = await saveBookmarks(directory, heading, cards, emptyStatuses(), { ...emptyStatuses(), highlights: [] }, selected);
  const loaded = await readBookmarks(directory, heading);
  assert.deepEqual(loaded, saved);
  assert.deepEqual(restoreHighlights(cards, loaded.highlights), selected);
  const updated = await saveBookmarks(directory, heading, cards, { ...emptyStatuses(), bookmarks: ['card-0'] }, loaded, restoreHighlights(cards, loaded.highlights));
  assert.deepEqual(restoreHighlights(cards, (await readBookmarks(directory, heading)).highlights), selected);
  assert.deepEqual(updated.bookmarks, bookmarkEntries(cards, ['card-0']));

  const legacy = { ...highlights[0], highlights: [{ side: 'back', text: 'Body' }] };
  files.set(await bookmarkFileName(heading), JSON.stringify({ version: 1, heading, bookmarks: [], highlights: [legacy] }));
  assert.deepEqual(restoreHighlights(cards, (await readBookmarks(directory, heading)).highlights), { 'card-1': legacy.highlights });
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
  const previous = { bookmarks: [missing], starred: [missing], notRequired: [missing] };
  const selected = { bookmarks: ['card-1'], starred: ['card-1'], notRequired: ['card-0'] };
  const saved = await saveBookmarks(directory, heading, cards, selected, previous);
  assert.deepEqual(await readBookmarks(directory, heading), saved);
  assert.deepEqual(saved.bookmarks, [missing, ...bookmarkEntries(cards, ['card-1'])]);
  assert.deepEqual(saved.starred, [missing, ...bookmarkEntries(cards, ['card-1'])]);
  assert.deepEqual(saved.notRequired, [missing, ...bookmarkEntries(cards, ['card-0'])]);
  assert.deepEqual(restoreStatuses(cards, saved), selected);
  files.set(filename, JSON.stringify({ version: 1, heading, bookmarks: [missing] }));
  assert.deepEqual(await readBookmarks(directory, heading), { bookmarks: [missing], starred: [], notRequired: [], highlights: [] });
  files.set(filename, JSON.stringify({ version: 1, heading, bookmarks: [], starred: [missing], notRequired: [] }));
  assert.deepEqual(await readBookmarks(directory, heading), { bookmarks: [missing], starred: [missing], notRequired: [], highlights: [] });
  files.set(filename, JSON.stringify({ version: 1, heading, bookmarks: [], starred: 'invalid' }));
  await assert.rejects(readBookmarks(directory, heading), /invalid/);
  files.set(filename, JSON.stringify({ version: 1, heading, bookmarks: [], highlights: [{ ...missing, highlights: [{ side: 'back', text: 'x', start: -1 }] }] }));
  await assert.rejects(readBookmarks(directory, heading), /invalid/);
  files.set(filename, 'not json');
  await assert.rejects(readBookmarks(directory, heading), /not valid JSON/);
});

test('star implies bookmark while bookmark alone does not imply star', () => {
  let statuses = toggleStatus(emptyStatuses(), 'bookmarks', 'card-0');
  assert.deepEqual(statuses, { bookmarks: ['card-0'], starred: [], notRequired: [] });
  statuses = toggleStatus(statuses, 'starred', 'card-1');
  assert.deepEqual(statuses, { bookmarks: ['card-0', 'card-1'], starred: ['card-1'], notRequired: [] });
  statuses = toggleStatus(statuses, 'starred', 'card-1');
  assert.deepEqual(statuses, { bookmarks: ['card-0', 'card-1'], starred: [], notRequired: [] });
  statuses = toggleStatus(statuses, 'starred', 'card-1');
  statuses = toggleStatus(statuses, 'bookmarks', 'card-1');
  assert.deepEqual(statuses, { bookmarks: ['card-0'], starred: [], notRequired: [] });
});

test('not-required cards are hidden in normal filters and can be restored', () => {
  const cards = parseCards('notes', 'First\nBody\n\n\nSecond\nOther').cards;
  let statuses = toggleStatus(emptyStatuses(), 'starred', 'card-0');
  statuses = toggleStatus(statuses, 'notRequired', 'card-0');
  assert.deepEqual(cardsForReview(cards, statuses, 'all').map((card) => card.id), ['card-1']);
  assert.deepEqual(cardsForReview(cards, statuses, 'bookmarks'), []);
  assert.deepEqual(cardsForReview(cards, statuses, 'starred'), []);
  assert.deepEqual(cardsForReview(cards, statuses, 'notRequired').map((card) => card.id), ['card-0']);
  statuses = toggleStatus(statuses, 'notRequired', 'card-0');
  assert.deepEqual(cardsForReview(cards, statuses, 'starred').map((card) => card.id), ['card-0']);
  assert.deepEqual(cardsForReview(cards, statuses, 'all').map((card) => card.id), ['card-0', 'card-1']);
});

test('statuses restore duplicate cards after shuffling', () => {
  const cards = parseCards('notes', 'Same\nBody\n\n\nSame\nBody').cards;
  const shuffled = [cards[1], cards[0]];
  const entries = {
    bookmarks: bookmarkEntries(shuffled, ['card-1']),
    starred: bookmarkEntries(shuffled, ['card-1']),
    notRequired: bookmarkEntries(shuffled, ['card-0']),
  };
  assert.deepEqual(restoreStatuses(shuffled, entries), { bookmarks: ['card-1'], starred: ['card-1'], notRequired: ['card-0'] });
});

test('source sequence restores numeric order without changing cards or filters', () => {
  const cards = Array.from({ length: 12 }, (_, index) => ({ id: `card-${index}`, front: `Card ${index}`, back: 'Body' }));
  const shuffled = [cards[10], cards[2], cards[11], ...cards.filter((card) => ![2, 10, 11].includes(Number(card.id.slice(5))))];
  const ordered = sourceOrder(shuffled);
  assert.deepEqual(ordered, cards);
  assert.equal(shuffled[0].id, 'card-10');
  const statuses = { bookmarks: ['card-10', 'card-2'], starred: ['card-10'], notRequired: ['card-2'] };
  assert.deepEqual(cardsForReview(ordered, statuses, 'bookmarks').map((card) => card.id), ['card-10']);
  assert.deepEqual(cardsForReview(ordered, statuses, 'notRequired').map((card) => card.id), ['card-2']);
  assert.deepEqual(sourceOrder([]), []);
});
