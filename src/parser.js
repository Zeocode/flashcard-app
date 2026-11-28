const normalize = (text) => text.replace(/\r\n?/g, '\n').trim();

function makeCard(front, back, index) {
  return { id: `card-${index}`, front, back };
}

export function parseNotes(input) {
  const text = normalize(input);
  if (!text) return { cards: [], error: 'Add some notes before creating your cards.' };

  const cards = text.split(/\n(?:[^\S\n]*\n){2,}/).map((block, index) => {
    const lines = block.trim().split('\n');
    const firstLine = lines[0].trim();
    const remaining = lines.slice(1).join('\n').trim();
    return makeCard(firstLine, remaining || block.trim(), index);
  });

  return { cards, error: '' };
}

export function parseMarkdown(input, headingLevels = 'all') {
  if (!['all', 'h1-h2', 'h1-h3'].includes(headingLevels)) return { cards: [], error: 'Choose a valid Markdown heading level.' };
  const maxLevel = headingLevels === 'h1-h2' ? 2 : headingLevels === 'h1-h3' ? 3 : 6;
  const text = normalize(input);
  if (!text) return { cards: [], error: 'Add some Markdown notes before creating your cards.' };

  const lines = text.split('\n');
  const cards = [];
  let heading = '';
  let body = [];
  let fence = null;

  function finishCard() {
    if (heading) cards.push(makeCard(heading, body.join('\n').trim() || heading, cards.length));
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (fence) {
      body.push(line);
      const close = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      continue;
    }

    const openingFence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (openingFence) {
      if (!heading) return { cards: [], error: 'Start Markdown notes with a heading before adding content.' };
      fence = openingFence[1];
      body.push(line);
      continue;
    }

    const atx = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/);
    const setext = !atx && line.trim() && i + 1 < lines.length && /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[i + 1]);
    const isBoundary = setext || (atx && atx[1].length <= maxLevel);
    if (isBoundary) {
      const nextHeading = atx ? (atx[2] || '').replace(/[ \t]+#+[ \t]*$/, '').trim() : line.trim();
      if (!nextHeading) return { cards: [], error: 'Add text to every Markdown heading.' };
      finishCard();
      heading = nextHeading;
      body = [];
      if (setext) i += 1;
    } else if (heading) {
      body.push(line);
    } else if (line.trim()) {
      return { cards: [], error: headingLevels === 'all' ? 'Start Markdown notes with a heading before adding content.' : `Start Markdown notes with a level 1 to ${maxLevel} heading before adding content.` };
    }
  }

  if (!heading) return { cards: [], error: 'Add a Markdown heading to create a card.' };
  finishCard();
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

export function parseCards(mode, input, notesFormat = 'text', headingLevels = 'all') {
  return mode === 'notes' ? (notesFormat === 'markdown' ? parseMarkdown(input, headingLevels) : parseNotes(input)) : parseQuestions(input);
}
