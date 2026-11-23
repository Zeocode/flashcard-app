import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNotes, parseQuestions } from '../src/parser.js';

test('notes are separated by blank lines and preserve multiline content', () => {
  const result = parseNotes('  First idea\r\nAn explanation.\r\nMore detail.\r\n \r\n\r\nSecond idea  ');
  assert.deepEqual(result.cards, [
    { id: 'card-0', front: 'First idea', back: 'An explanation.\nMore detail.' },
    { id: 'card-1', front: 'Second idea', back: 'Second idea' },
  ]);
  assert.equal(result.error, '');
});

test('single-line notes use a short preview and retain the full text', () => {
  const text = 'A'.repeat(90);
  const { cards } = parseNotes(text);
  assert.equal(cards[0].front, `${'A'.repeat(77)}...`);
  assert.equal(cards[0].back, text);
  assert.ok(parseNotes(' \n ').error);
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
