import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCards, parseMarkdown, parseNotes, parseQuestions } from '../src/parser.js';

test('notes are separated by two blank lines and preserve single blank lines', () => {
  const result = parseNotes('  First idea\r\nAn explanation.\r\n\r\nMore detail.\r\n \r\n\t\r\nSecond idea  ');
  assert.deepEqual(result.cards, [
    { id: 'card-0', front: 'First idea', back: 'An explanation.\n\nMore detail.' },
    { id: 'card-1', front: 'Second idea', back: 'Second idea' },
  ]);
  assert.equal(result.error, '');
});

test('single-line notes retain the full heading and text', () => {
  const text = 'A'.repeat(90);
  const { cards } = parseNotes(text);
  assert.equal(cards[0].front, text);
  assert.equal(cards[0].back, text);
  assert.ok(parseNotes(' \n ').error);
});

test('multiple blank separator lines do not create empty cards', () => {
  const { cards } = parseNotes('First\nAnswer\n\n\n\n\nSecond\nAnswer');
  assert.deepEqual(cards.map(({ front }) => front), ['First', 'Second']);
});

test('Markdown headings at any level start cards, preserving content and blank lines', () => {
  const result = parseMarkdown('# First #\r\nDetails\r\n\r\nMore\r\n## Second\r\nContent\r\nThird\r\n=====\r\nLast');
  assert.deepEqual(result, { cards: [
    { id: 'card-0', front: 'First', back: 'Details\n\nMore' },
    { id: 'card-1', front: 'Second', back: 'Content' },
    { id: 'card-2', front: 'Third', back: 'Last' },
  ], error: '' });
});

test('Markdown ignores headings inside code fences and keeps heading-only cards', () => {
  const result = parseMarkdown('# First\n```md\n# not a heading\n```\n~~~\n## still code\n~~~\n# Second');
  assert.deepEqual(result.cards, [
    { id: 'card-0', front: 'First', back: '```md\n# not a heading\n```\n~~~\n## still code\n~~~' },
    { id: 'card-1', front: 'Second', back: 'Second' },
  ]);
});

test('Markdown rejects text before a heading and empty headings without losing cards silently', () => {
  for (const input of ['', 'No heading', 'Introduction\n# Heading\nText', '# Heading\nText\n#']) {
    const result = parseMarkdown(input);
    assert.ok(result.error);
    assert.deepEqual(result.cards, []);
  }
});

test('format selection applies only to notes', () => {
  assert.equal(parseCards('notes', '# Heading\nBody', 'markdown').cards[0].front, 'Heading');
  assert.equal(parseCards('notes', '# Heading\nBody').cards[0].front, '# Heading');
  assert.equal(parseCards('qna', 'Question?\nAnswer', 'markdown').cards[0].front, 'Question?');
});

test('questions support prefixes, inline answers, and no blank separators', () => {
  const result = parseQuestions('Q: What is recall? A: Remembering.\r\nWhy practice?\r\nA: To learn.\r\nMore detail.');
  assert.deepEqual(result.cards, [
    { id: 'card-0', front: 'What is recall?', back: 'Remembering.' },
    { id: 'card-1', front: 'Why practice?', back: 'To learn.\nMore detail.' },
  ]);
  assert.equal(result.error, '');
});

test('questions reject missing answers or text before the first question', () => {
  for (const input of ['', 'No question here', 'Introduction\nWhat is this?\nAnswer', 'First?\nAnswer\nSecond?', '?\nAnswer']) {
    const result = parseQuestions(input);
    assert.ok(result.error, `Expected an error for ${JSON.stringify(input)}`);
    assert.deepEqual(result.cards, []);
  }
});
