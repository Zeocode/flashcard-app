import { createElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { highlightRanges } from './highlights.js';

function pieces(text, offset, ranges) {
  const result = [];
  let cursor = 0;
  for (const range of ranges) {
    const start = Math.max(0, range.start - offset);
    const end = Math.min(text.length, range.end - offset);
    if (start >= end) continue;
    if (start > cursor) result.push({ text: text.slice(cursor, start), marked: false });
    result.push({ text: text.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < text.length) result.push({ text: text.slice(cursor), marked: false });
  return result;
}

export function HighlightedText({ text, highlights = [] }) {
  return pieces(text, 0, highlightRanges(text, highlights)).map((piece, index) =>
    piece.marked ? createElement('mark', { key: index }, piece.text) : piece.text);
}

function highlightMarkdown({ highlights }) {
  return (tree) => {
    const texts = [];
    function collect(node) {
      if (node.type === 'text') texts.push(node.value);
      else if (node.type === 'element' && node.tagName === 'img') texts.push(node.properties.alt || '');
      else if (node.children) node.children.forEach(collect);
    }
    collect(tree);
    const ranges = highlightRanges(texts.join(''), highlights);
    if (!ranges.length) return;
    let offset = 0;
    function decorate(node) {
      if (!node.children) return;
      node.children = node.children.flatMap((child) => {
        const isImage = child.type === 'element' && child.tagName === 'img';
        if (child.type === 'text' || isImage) {
          const text = isImage ? child.properties.alt || '' : child.value;
          const result = pieces(text, offset, ranges).map((piece) => {
            const textNode = { type: 'text', value: piece.text };
            return piece.marked ? { type: 'element', tagName: 'mark', properties: {}, children: [textNode] } : textNode;
          });
          offset += text.length;
          return result;
        }
        decorate(child);
        return [child];
      });
    }
    decorate(tree);
  };
}

const components = {
  a({ node, children, ...props }) {
    return createElement('a', { ...props, target: '_blank', rel: 'noopener noreferrer', onClick: (event) => event.stopPropagation() }, children);
  },
  img({ alt }) {
    return alt || '';
  },
};

export function MarkdownContent({ text, highlights = [] }) {
  return createElement(ReactMarkdown, {
    remarkPlugins: [remarkGfm],
    rehypePlugins: [[highlightMarkdown, { highlights }]],
    components,
    skipHtml: true,
  }, text);
}
