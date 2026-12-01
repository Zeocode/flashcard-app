export function highlightRanges(text, highlights) {
  const ranges = [];
  for (const highlight of highlights) {
    const phrase = typeof highlight === 'string' ? highlight : highlight.text;
    if (!phrase) continue;
    const start = typeof highlight === 'string' || highlight.start === undefined
      ? text.indexOf(phrase)
      : highlight.start;
    if (start >= 0 && text.slice(start, start + phrase.length) === phrase) {
      ranges.push({ start, end: start + phrase.length });
    }
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  return ranges.reduce((merged, range) => {
    const previous = merged[merged.length - 1];
    if (previous && range.start < previous.end) previous.end = Math.max(previous.end, range.end);
    else merged.push({ ...range });
    return merged;
  }, []);
}

export function sameHighlight(highlight, selection, text) {
  if (!selection || highlight.text !== selection.text) return false;
  const start = highlight.start === undefined ? text.indexOf(highlight.text) : highlight.start;
  return start === selection.start;
}

export function selectionFromRange(root, range) {
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const before = range.cloneRange();
  before.selectNodeContents(root);
  before.setEnd(range.startContainer, range.startOffset);
  const raw = range.cloneContents().textContent;
  const text = raw.trim();
  if (!text) return null;
  return { text, start: before.cloneContents().textContent.length + raw.length - raw.trimStart().length };
}

export function updateSelectionPreview(registry, HighlightType, range) {
  if (!registry || !HighlightType) return;
  if (range) registry.set('card-selection-preview', new HighlightType(range.cloneRange()));
  else registry.delete('card-selection-preview');
}
