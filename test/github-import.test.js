import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchGithubMarkdown, githubMarkdownUrl } from '../src/github-import.js';

test('GitHub file and raw URLs resolve to raw Markdown without query or fragment', () => {
  assert.deepEqual(githubMarkdownUrl(' https://github.com/org/repo/blob/main/docs/Some%20notes.MD?plain=1#heading '), {
    url: 'https://raw.githubusercontent.com/org/repo/main/docs/Some%20notes.MD',
    filename: 'Some notes.MD',
  });
  assert.deepEqual(githubMarkdownUrl('https://raw.githubusercontent.com/org/repo/feature%2Fnotes/docs/note.md'), {
    url: 'https://raw.githubusercontent.com/org/repo/feature%2Fnotes/docs/note.md',
    filename: 'note.md',
  });
});

test('rejects invalid URLs, non-GitHub hosts, credentials, and non-Markdown files', () => {
  for (const url of [
    'not a URL',
    'http://github.com/org/repo/blob/main/file.md',
    'https://github.com.evil.example/org/repo/blob/main/file.md',
    'https://user:token@github.com/org/repo/blob/main/file.md',
    'https://github.com/org/repo/tree/main/file.md',
    'https://github.com/org/repo/blob/main/file.txt',
    'https://raw.githubusercontent.com/org/repo/main/',
    'https://raw.githubusercontent.com/org/repo/main/bad%ZZ.md',
    'https://raw.githubusercontent.com/org/repo/main/a%2Fb.md',
  ]) {
    assert.throws(() => githubMarkdownUrl(url), Error, url);
  }
});

test('fetches a public file without credentials and preserves Markdown', async () => {
  let request;
  const result = await fetchGithubMarkdown('https://github.com/org/repo/blob/main/note.md', async (...args) => {
    request = args;
    return { ok: true, text: async () => '# Heading\n\nBody' };
  });
  assert.deepEqual(request, ['https://raw.githubusercontent.com/org/repo/main/note.md', { credentials: 'omit', redirect: 'error' }]);
  assert.deepEqual(result, { filename: 'note.md', content: '# Heading\n\nBody' });
});

test('reports missing files, HTTP errors, network errors, and Git LFS pointers', async () => {
  const url = 'https://github.com/org/repo/blob/main/note.md';
  await assert.rejects(fetchGithubMarkdown(url, async () => ({ ok: false, status: 404 })), /not found.*public/);
  await assert.rejects(fetchGithubMarkdown(url, async () => ({ ok: false, status: 429 })), /HTTP 429/);
  await assert.rejects(fetchGithubMarkdown(url, async () => { throw new Error('offline'); }), /connection/);
  await assert.rejects(fetchGithubMarkdown(url, async () => ({
    ok: true, text: async () => 'version https://git-lfs.github.com/spec/v1\r\noid sha256:abc',
  })), /Git LFS/);
});
