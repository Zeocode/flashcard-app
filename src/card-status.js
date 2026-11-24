import { restoreBookmarks } from './bookmark-source.js';

export const emptyStatuses = () => ({ bookmarks: [], starred: [], notRequired: [] });

export function restoreStatuses(cards, entries) {
  const sourceOrder = [...cards].sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
  const starred = restoreBookmarks(sourceOrder, entries.starred);
  return {
    bookmarks: [...new Set([...restoreBookmarks(sourceOrder, entries.bookmarks), ...starred])],
    starred,
    notRequired: restoreBookmarks(sourceOrder, entries.notRequired),
  };
}

export function toggleStatus(statuses, type, id) {
  const next = { ...statuses, [type]: statuses[type].includes(id)
    ? statuses[type].filter((value) => value !== id)
    : [...statuses[type], id] };
  if (type === 'starred' && next.starred.includes(id) && !next.bookmarks.includes(id)) {
    next.bookmarks = [...next.bookmarks, id];
  }
  if (type === 'bookmarks' && !next.bookmarks.includes(id)) {
    next.starred = next.starred.filter((value) => value !== id);
  }
  return next;
}

export function cardsForReview(cards, statuses, filter) {
  return cards.filter((card) => {
    if (filter === 'notRequired') return statuses.notRequired.includes(card.id);
    if (statuses.notRequired.includes(card.id)) return false;
    return filter === 'all' || statuses[filter].includes(card.id);
  });
}
