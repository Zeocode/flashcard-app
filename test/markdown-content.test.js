import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HighlightedText, MarkdownContent } from '../src/markdown-content.js';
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

test('highlights render on plain text and Markdown content without interpreting text as markup', () => {
  const plain = renderToStaticMarkup(createElement(HighlightedText, { text: 'Keep <safe> and mark this phrase.', highlights: ['this phrase'] }));
  const markdown = renderToStaticMarkup(createElement(MarkdownContent, { text: '# Topic\n\nA **marked phrase** here.', highlights: ['marked phrase'] }));
  assert.equal(plain, 'Keep &lt;safe&gt; and mark <mark>this phrase</mark>.');
  assert.match(markdown, /<mark>marked phrase<\/mark>/);
  assert.match(markdown, /<strong><mark>marked phrase<\/mark><\/strong>/);
});

test('highlights render within fenced code blocks, including multiline and nested blocks', () => {
  const text = '```js\nconst answer = 42;\nreturn answer < 50;\n```\n\n- Example:\n\n  ```js\n  const answer = 42;\n  ```';
  const html = renderToStaticMarkup(createElement(MarkdownContent, {
    text,
    highlights: ['answer = 42;\nreturn answer', 'const'],
  }));
  assert.match(html, /<pre><code class="language-js"><mark>const<\/mark> <mark>answer = 42;\nreturn answer<\/mark> &lt; 50;\n<\/code><\/pre>/);
  assert.match(html, /<pre><code class="language-js">const answer = 42;\n<\/code><\/pre>/);
  assert.doesNotMatch(html, /<mark><mark>/);
});

test('only the selected occurrence is highlighted across Markdown nodes and code blocks', () => {
  const markdown = '`same` same\n\n```\nsame\n```';
  const plain = 'same same same';
  const html = renderToStaticMarkup(createElement(MarkdownContent, {
    text: markdown,
    highlights: [{ text: 'same', start: 5 }, { text: 'same', start: 10 }],
  }));
  assert.match(html, /<code>same<\/code> <mark>same<\/mark>/);
  assert.match(html, /<pre><code><mark>same<\/mark>\n<\/code><\/pre>/);
  assert.equal(renderToStaticMarkup(createElement(HighlightedText, {
    text: plain, highlights: [{ text: 'same', start: 5 }],
  })), 'same <mark>same</mark> same');
});

test('a selection spanning Markdown formatting preserves its position', () => {
  const html = renderToStaticMarkup(createElement(MarkdownContent, {
    text: 'same **same** same',
    highlights: [{ text: 'same same', start: 5 }],
  }));
  assert.equal(html, '<p>same <strong><mark>same</mark></strong><mark> same</mark></p>');
});
