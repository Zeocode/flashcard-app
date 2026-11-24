import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownContent } from '../src/markdown-content.js';
import { parseCards } from '../src/parser.js';
import { bookmarkEntries, restoreBookmarks } from '../src/bookmark-source.js';

const render = (text) => renderToStaticMarkup(createElement(MarkdownContent, { text }));

test('Markdown cards render formatting while keeping source content for bookmark matching', () => {
  const source = '# **Topic**\n\n**Bold** and *italic*\n\n- One\n- Two\n\n[Link](https://example.com)\n\n```js\nconst x = 1;\n```';
  const cards = parseCards('notes', source, 'markdown').cards;
  assert.equal(cards[0].front, '**Topic**');
  const heading = render(cards[0].front);
  const body = render(cards[0].back);
  assert.match(heading, /<strong>Topic<\/strong>/);
  assert.match(body, /<strong>Bold<\/strong> and <em>italic<\/em>/);
  assert.match(body, /<li>One<\/li>/);
  assert.match(body, /href="https:\/\/example.com"/);
  assert.match(body, /<pre><code class="language-js">const x = 1;/);
  assert.deepEqual(restoreBookmarks(parseCards('notes', source, 'markdown').cards, bookmarkEntries(cards, ['card-0'])), ['card-0']);
});

test('Markdown renders tables and safe links without loading images or raw HTML', () => {
  const html = render('| A | B |\n| - | - |\n| x | y |\n\n![diagram](https://example.com/image.png)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))');
  assert.match(html, /<table>/);
  assert.match(html, /diagram/);
  assert.doesNotMatch(html, /<img|<script|javascript:/i);
});

test('Markdown code preserves literal markup', () => {
  const html = render('`**not bold**`\n\n```\n# literal\n```');
  assert.match(html, /<code>\*\*not bold\*\*<\/code>/);
  assert.match(html, /<code># literal\n<\/code>/);
});
