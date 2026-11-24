import { createElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components = {
  a({ node, children, ...props }) {
    return createElement('a', { ...props, target: '_blank', rel: 'noopener noreferrer', onClick: (event) => event.stopPropagation() }, children);
  },
  img({ alt }) {
    return alt || '';
  },
};

export function MarkdownContent({ text }) {
  return createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], components, skipHtml: true }, text);
}
