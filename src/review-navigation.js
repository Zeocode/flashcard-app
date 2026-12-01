export function reviewStep(index, count, flipped, answersInNavigation, direction) {
  if (answersInNavigation) {
    if (direction === 1 && !flipped) return { index, flipped: true };
    if (direction === -1 && flipped) return { index, flipped: false };
  }

  const next = index + direction;
  if (next < 0 || next >= count) return null;
  return { index: next, flipped: answersInNavigation && direction === -1 };
}

export function manualFlip(flipped, answersInNavigation) {
  return answersInNavigation ? flipped : !flipped;
}
