const PREFIX = '<!-- flashcards-bookmarks:v1 ';
const SUFFIX = ' -->';

export function sourceOrder(cards) {
  return [...cards].sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
}

export function readBookmarkSource(source) {
  const text = source.replace(/^\uFEFF/, '');
  if (!text.startsWith(PREFIX)) return { content: source, entries: [], error: '' };
  const end = text.indexOf('\n');
  const line = (end === -1 ? text : text.slice(0, end)).replace(/\r$/, '');
  if (!line.endsWith(SUFFIX)) return { content: source, entries: [], error: 'The bookmark tag is invalid. Correct or remove it before continuing.' };
  try {
    const entries = JSON.parse(line.slice(PREFIX.length, -SUFFIX.length));
    if (!Array.isArray(entries) || !entries.every((entry) => entry && typeof entry.front === 'string' && typeof entry.back === 'string' && Number.isInteger(entry.occurrence) && entry.occurrence >= 0)) throw new Error('Invalid entries');
    return { content: end === -1 ? '' : text.slice(end + 1), entries, error: '' };
  } catch {
    return { content: source, entries: [], error: 'The bookmark tag is invalid. Correct or remove it before continuing.' };
  }
}

export function bookmarkEntries(cards, bookmarks) {
  const counts = new Map();
  return sourceOrder(cards).flatMap((card) => {
    const key = JSON.stringify([card.front, card.back]);
    const occurrence = counts.get(key) || 0;
    counts.set(key, occurrence + 1);
    return bookmarks.includes(card.id) ? [{ front: card.front, back: card.back, occurrence }] : [];
  });
}

export function restoreBookmarks(cards, entries) {
  const counts = new Map();
  return cards.filter((card) => {
    const key = JSON.stringify([card.front, card.back]);
    const occurrence = counts.get(key) || 0;
    counts.set(key, occurrence + 1);
    return entries.some((entry) => entry.front === card.front && entry.back === card.back && entry.occurrence === occurrence);
  }).map((card) => card.id);
}

export function highlightEntries(cards, highlights) {
  const counts = new Map();
  return sourceOrder(cards).flatMap((card) => {
    const key = JSON.stringify([card.front, card.back]);
    const occurrence = counts.get(key) || 0;
    counts.set(key, occurrence + 1);
    const selections = [...new Map((highlights[card.id] || [])
      .filter((highlight) => highlight && ['front', 'back'].includes(highlight.side) && typeof highlight.text === 'string' && highlight.text)
      .map((highlight) => [JSON.stringify([highlight.side, highlight.text, highlight.start]), {
        side: highlight.side,
        text: highlight.text,
        ...(highlight.start === undefined ? {} : { start: highlight.start }),
      }])).values()];
    return selections.length ? [{ front: card.front, back: card.back, occurrence, highlights: selections }] : [];
  });
}

export function restoreHighlights(cards, entries = []) {
  const saved = new Map(entries.map((entry) => [
    JSON.stringify([entry.front, entry.back, entry.occurrence]),
    entry.highlights || [],
  ]));
  const counts = new Map();
  return Object.fromEntries(sourceOrder(cards).flatMap((card) => {
    const key = JSON.stringify([card.front, card.back]);
    const occurrence = counts.get(key) || 0;
    counts.set(key, occurrence + 1);
    const selections = saved.get(JSON.stringify([card.front, card.back, occurrence]));
    return selections?.length ? [[card.id, selections]] : [];
  }));
}
