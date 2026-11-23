const normalize = (text) => text.replace(/\r\n?/g, '\n').trim();

function makeCard(front, back, index) {
  return { id: `card-${index}`, front, back };
}

export function parseNotes(input) {
  const text = normalize(input);
  if (!text) return { cards: [], error: 'Add some notes before creating your cards.' };

  const cards = text.split(/\n\s*\n+/).map((block, index) => {
    const lines = block.trim().split('\n');
    const firstLine = lines[0].trim();
    const remaining = lines.slice(1).join('\n').trim();
    const preview = firstLine.length > 80 ? `${firstLine.slice(0, 77).trimEnd()}...` : firstLine;
    return makeCard(remaining ? firstLine : preview, remaining || block.trim(), index);
  });

  return { cards, error: '' };
}

export function parseQuestions(input) {
  const text = normalize(input);
  if (!text) return { cards: [], error: 'Add some questions and answers before creating your cards.' };

  const cards = [];
  let question = '';
  let answer = [];

  function finishQuestion() {
    if (!question) return '';
    const back = answer.join('\n').trim().replace(/^A:\s*/i, '').trim();
    if (!back) return `Add an answer for "${question}".`;
    cards.push(makeCard(question, back, cards.length));
    return '';
  }

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const questionMark = line.indexOf('?');
    if (questionMark !== -1) {
      const error = finishQuestion();
      if (error) return { cards: [], error };
      question = line.slice(0, questionMark + 1).replace(/^Q:\s*/i, '').trim();
      if (question === '?') return { cards: [], error: 'Add text before the question mark.' };
      answer = [line.slice(questionMark + 1).trim()];
    } else if (question) {
      answer.push(rawLine);
    } else if (line) {
      return { cards: [], error: 'Start with a question ending in a question mark.' };
    }
  }

  if (!question) return { cards: [], error: 'Add a question ending in a question mark.' };
  const error = finishQuestion();
  return error ? { cards: [], error } : { cards, error: '' };
}

export function parseCards(mode, input) {
  return mode === 'notes' ? parseNotes(input) : parseQuestions(input);
}
