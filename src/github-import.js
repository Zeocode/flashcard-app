export function githubMarkdownUrl(input) {
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error('Enter a valid GitHub Markdown file URL.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    throw new Error('Use an HTTPS GitHub Markdown file URL without credentials.');
  }
  const parts = url.pathname.split('/').slice(1);
  if (url.hostname === 'github.com') {
    if (parts.length < 5 || parts[2] !== 'blob') throw new Error('Use a GitHub file URL containing /blob/.');
    parts.splice(2, 1);
  } else if (url.hostname !== 'raw.githubusercontent.com') {
    throw new Error('Use a github.com or raw.githubusercontent.com file URL.');
  }
  if (parts.length < 4 || parts.some((part) => !part)) throw new Error('The GitHub file URL is incomplete.');
  let filename;
  try {
    filename = decodeURIComponent(parts[parts.length - 1]);
  } catch {
    throw new Error('The GitHub file URL contains invalid encoding.');
  }
  if (!/\.md$/i.test(filename) || /[/\\]/.test(filename)) throw new Error('Choose a Markdown file ending in .md.');
  return { url: `https://raw.githubusercontent.com/${parts.join('/')}`, filename };
}

export async function fetchGithubMarkdown(input, fetchFile = fetch) {
  const { url, filename } = githubMarkdownUrl(input);
  let response;
  try {
    response = await fetchFile(url, { credentials: 'omit', redirect: 'error' });
  } catch {
    throw new Error('Could not reach GitHub. Check your connection and try again.');
  }
  if (!response.ok) {
    if (response.status === 404) throw new Error('GitHub file not found. Check the URL and confirm the repository is public.');
    throw new Error(`GitHub returned HTTP ${response.status}. Please try again.`);
  }
  const content = await response.text();
  if (/^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\n/.test(content)) {
    throw new Error('Git LFS files are not supported. Download the Markdown file and upload it instead.');
  }
  return { content, filename };
}
