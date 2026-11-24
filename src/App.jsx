import { useEffect, useRef, useState } from 'react';
import { parseCards } from './parser.js';
import { bookmarkEntries, readBookmarkSource, restoreBookmarks, writeBookmarkSource } from './bookmark-source.js';

const STORAGE_KEY = 'margin-flashcards-v1';
const MIN_FONT_SIZE = 14;
const MAX_FONT_SIZE = 30;
const FONT_SIZE_STEP = 2;
const DEFAULT_FONT_SIZE = 18;
const EXAMPLES = {
  notes: `The Feynman technique
Explain a concept in simple terms as if you were teaching it to someone else. Identify gaps, revisit the material, and simplify.


Active recall
Test yourself on what you know instead of passively rereading. Retrieving information strengthens your memory.


Spaced repetition
Review information at increasing intervals over time to make it stick for the long run.`,
  qna: `What is active recall?
The practice of retrieving information from memory instead of simply rereading it.

Why does spaced repetition work?
It revisits information at increasing intervals, just as you're about to forget it.

What is the Feynman technique?
Explaining an idea simply to find and fill gaps in your understanding.`,
};

const initialState = {
  mode: 'notes',
  source: '',
  cards: [],
  index: 0,
  fontSize: DEFAULT_FONT_SIZE,
  bookmarks: [],
  notesFormat: 'text',
};

function defaultTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readSavedState() {
  const defaultState = { ...initialState, theme: defaultTheme() };
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { state: defaultState, warning: '' };
    const data = JSON.parse(saved);
    if (
      data.version !== 1 ||
      !['notes', 'qna'].includes(data.mode) ||
      typeof data.source !== 'string' ||
      !Array.isArray(data.cards) ||
      !data.cards.every((card) => card && typeof card.id === 'string' && typeof card.front === 'string' && typeof card.back === 'string') ||
      (data.fontSize !== undefined && (!Number.isInteger(data.fontSize) || data.fontSize < MIN_FONT_SIZE || data.fontSize > MAX_FONT_SIZE || (data.fontSize - MIN_FONT_SIZE) % FONT_SIZE_STEP !== 0)) ||
      !Number.isInteger(data.index) ||
      data.index < 0 ||
      (data.cards.length > 0 && data.index >= data.cards.length) ||
      (data.cards.length === 0 && data.index !== 0)
    ) {
      throw new Error('Invalid saved deck');
    }
    const bookmarks = Array.isArray(data.bookmarks)
      ? [...new Set(data.bookmarks.filter((id) => typeof id === 'string' && data.cards.some((card) => card.id === id)))]
      : [];
    return { state: { mode: data.mode, source: data.source, cards: data.cards, index: data.index, bookmarks, notesFormat: data.notesFormat === 'markdown' ? 'markdown' : 'text', fontSize: data.fontSize ?? DEFAULT_FONT_SIZE, theme: data.theme === 'dark' || data.theme === 'light' ? data.theme : defaultState.theme }, warning: '' };
  } catch {
    return { state: defaultState, warning: 'Your saved session could not be loaded. You can still create a new deck.' };
  }
}

function Icon({ name, size = 18, className = '' }) {
  const paths = {
    spark: <><path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3z" /><path d="M19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15z" /></>,
    arrow: <><path d="M5 12h14" /><path d="m14 7 5 5-5 5" /></>,
    back: <><path d="M19 12H5" /><path d="m10 7-5 5 5 5" /></>,
    up: <><path d="M12 19V5" /><path d="m7 10 5-5 5 5" /></>,
    down: <><path d="M12 5v14" /><path d="m7 14 5 5 5-5" /></>,
    shuffle: <><path d="M3 7h3c5 0 7 10 12 10h3" /><path d="m18 14 3 3-3 3" /><path d="M3 17h3c2 0 3.5-1.6 5-3.5M14 8.5C15.2 7.5 16.4 7 18 7h3" /><path d="m18 4 3 3-3 3" /></>,
    flip: <><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 7l2 5M4 12l2 5a7 7 0 0 0 12.5-2" /></>,
    book: <><path d="M4 5.5c2.8-1 5.5-.5 8 1.2 2.5-1.7 5.2-2.2 8-1.2v13c-2.8-1-5.5-.5-8 1.2-2.5-1.7-5.2-2.2-8-1.2z" /><path d="M12 6.7v13" /></>,
    bookmark: <path d="M6 4h12v17l-6-4-6 4z" />,
    moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  };
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function App() {
  const [saved] = useState(readSavedState);
  const [mode, setMode] = useState(saved.state.mode);
  const [source, setSource] = useState(saved.state.source);
  const [notesFormat, setNotesFormat] = useState(saved.state.notesFormat);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileHandle, setFileHandle] = useState(null);
  const [message, setMessage] = useState('');
  const [cards, setCards] = useState(saved.state.cards);
  const [index, setIndex] = useState(saved.state.index);
  const [bookmarks, setBookmarks] = useState(saved.state.bookmarks);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [fontSize, setFontSize] = useState(saved.state.fontSize);
  const [theme, setTheme] = useState(saved.state.theme);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState('');
  const [storageWarning, setStorageWarning] = useState(saved.warning);
  const [activeTab, setActiveTab] = useState('editor');
  const editorTabRef = useRef(null);
  const reviewTabRef = useRef(null);
  const flashcardRef = useRef(null);
  const focusCardAfterGenerate = useRef(false);
  const bookmarkedFilterRef = useRef(null);
  const fileRequestRef = useRef(0);
  const fileContentsRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, mode, source, cards, index, fontSize, theme, bookmarks, notesFormat }));
    } catch {
      setStorageWarning('Your session could not be saved in this browser. You can still review your cards.');
    }
  }, [mode, source, cards, index, fontSize, theme, bookmarks, notesFormat]);

  const reviewCards = bookmarkedOnly ? cards.filter((card) => bookmarks.includes(card.id)) : cards;
  const currentCard = reviewCards.find((card) => card.id === cards[index]?.id);
  const reviewIndex = currentCard ? reviewCards.indexOf(currentCard) : -1;

  useEffect(() => {
    if (flashcardRef.current) flashcardRef.current.scrollTop = 0;
  }, [currentCard, flipped]);

  useEffect(() => {
    if (activeTab === 'review' && currentCard && focusCardAfterGenerate.current) {
      flashcardRef.current?.focus();
      focusCardAfterGenerate.current = false;
    }
  }, [activeTab, currentCard]);

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  async function loadFile(file, handle = null) {
    if (!file) return;
    const request = ++fileRequestRef.current;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setError('Choose a .txt or .md file.');
      return;
    }
    setFileLoading(true);
    setError('');
    try {
      const content = await file.text();
      if (request !== fileRequestRef.current) return;
      setSource(content);
      setFileName(file.name);
      setFileHandle(handle);
      fileContentsRef.current = content;
      setMessage('');
      setNotesFormat(/\.md$/i.test(file.name) ? 'markdown' : 'text');
      if (/\.md$/i.test(file.name)) setMode('notes');
    } catch {
      if (request === fileRequestRef.current) setError('The file could not be read. Please try again.');
    } finally {
      if (request === fileRequestRef.current) setFileLoading(false);
    }
  }

  function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    loadFile(file);
  }

  async function openEditableFile() {
    try {
      const [handle] = await window.showOpenFilePicker({ types: [{ description: 'Notes files', accept: { 'text/plain': ['.txt'], 'text/markdown': ['.md'] } }], multiple: false });
      await loadFile(await handle.getFile(), handle);
    } catch (err) {
      if (err.name !== 'AbortError') setError('The file could not be opened for editing. Try uploading or downloading instead.');
    }
  }

  async function saveOriginal() {
    setError('');
    setMessage('');
    try {
      if (await (await fileHandle.getFile()).text() !== fileContentsRef.current) {
        setError('The original file changed since it was opened. Reopen it before saving to avoid overwriting those changes.');
        return;
      }
      const writable = await fileHandle.createWritable();
      await writable.write(source);
      await writable.close();
      fileContentsRef.current = source;
      setMessage('Saved to the original file.');
    } catch {
      setError('The original file could not be saved. Check permission or download a copy.');
    }
  }

  async function copySource() {
    try {
      await navigator.clipboard.writeText(source);
      setError('');
      setMessage('Source copied, including its bookmark tag.');
    } catch {
      setError('Could not copy automatically. Select and copy the source text manually.');
    }
  }

  function downloadSource() {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || (notesFormat === 'markdown' && mode === 'notes' ? 'flashcards.md' : 'flashcards.txt');
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Download started.');
    setError('');
  }

  function selectTab(tab) {
    setActiveTab(tab);
    (tab === 'editor' ? editorTabRef : reviewTabRef).current?.focus();
  }

  function handleTabKeyDown(event) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      selectTab(activeTab === 'editor' ? 'review' : 'editor');
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      selectTab(event.key === 'Home' ? 'editor' : 'review');
    }
  }

  function generate() {
    const tagged = readBookmarkSource(source);
    if (tagged.error) {
      setError(tagged.error);
      return;
    }
    const result = parseCards(mode, tagged.content, notesFormat);
    if (result.error) {
      setError(result.error);
      return;
    }
    const restored = restoreBookmarks(result.cards, tagged.entries);
    setCards(result.cards);
    setIndex(0);
    setBookmarks(restored);
    setBookmarkedOnly(false);
    setFlipped(false);
    setError('');
    setMessage(restored.length < tagged.entries.length ? 'Some saved bookmarks could not be matched to the current source.' : '');
    focusCardAfterGenerate.current = true;
    selectTab('review');
  }

  function navigate(nextIndex) {
    setIndex(cards.indexOf(reviewCards[nextIndex]));
    setFlipped(false);
  }

  useEffect(() => {
    function handleReviewKeyDown(event) {
      if (activeTab !== 'review' || !currentCard || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="tab"]')) return;
      if (event.key === 'Enter') {
        if (target instanceof Element && target.closest('button, a[href]') && target !== flashcardRef.current) return;
        if (event.repeat) return;
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const nextIndex = reviewIndex + (event.key === 'ArrowLeft' ? -1 : 1);
        if (nextIndex >= 0 && nextIndex < reviewCards.length) {
          setIndex(cards.indexOf(reviewCards[nextIndex]));
          setFlipped(false);
        }
      }
    }

    window.addEventListener('keydown', handleReviewKeyDown);
    return () => window.removeEventListener('keydown', handleReviewKeyDown);
  }, [activeTab, currentCard, reviewIndex, reviewCards, cards]);

  function setReviewFilter(onlyBookmarks) {
    setBookmarkedOnly(onlyBookmarks);
    if (onlyBookmarks && !bookmarks.includes(cards[index]?.id)) {
      const firstBookmark = cards.findIndex((card) => bookmarks.includes(card.id));
      if (firstBookmark !== -1) setIndex(firstBookmark);
    }
    setFlipped(false);
  }

  function toggleBookmark() {
    const nextBookmarks = bookmarks.includes(currentCard.id) ? bookmarks.filter((id) => id !== currentCard.id) : [...bookmarks, currentCard.id];
    const tagged = readBookmarkSource(source);
    const parsed = tagged.error ? null : parseCards(mode, tagged.content, notesFormat);
    const sameDeck = parsed && !parsed.error && parsed.cards.length === cards.length && parsed.cards.every((card) => cards.some((existing) => existing.id === card.id && existing.front === card.front && existing.back === card.back));
    if (sameDeck) {
      const updated = writeBookmarkSource(source, bookmarkEntries(cards, nextBookmarks));
      setSource(updated.content);
      setMessage('Bookmark tag updated in the source. Copy or save it to keep these bookmarks.');
      setError('');
    } else {
      setMessage('The source has changed since this deck was created. Regenerate the deck before saving bookmarks to the source.');
    }
    if (bookmarks.includes(currentCard.id)) {
      const remaining = nextBookmarks;
      setBookmarks(remaining);
      if (bookmarkedOnly) {
        const remainingCards = cards.filter((card) => remaining.includes(card.id));
        if (remainingCards.length) {
          setIndex(cards.indexOf(remainingCards[Math.min(reviewIndex, remainingCards.length - 1)]));
        } else {
          bookmarkedFilterRef.current?.focus();
        }
        setFlipped(false);
      }
    } else {
      setBookmarks(nextBookmarks);
    }
  }

  function shuffle() {
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setCards(shuffled);
    setIndex(bookmarkedOnly ? shuffled.findIndex((card) => bookmarks.includes(card.id)) : 0);
    setFlipped(false);
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <main>
        <div className="workspace">
          <div className="top-controls">
            <div className="screen-tabs" role="tablist" aria-label="Study screens" onKeyDown={handleTabKeyDown}>
              <button ref={editorTabRef} type="button" role="tab" id="editor-tab" aria-selected={activeTab === 'editor'} aria-controls="editor-panel" tabIndex={activeTab === 'editor' ? 0 : -1} onClick={() => selectTab('editor')}>01 <span>Paste your content</span></button>
              <button ref={reviewTabRef} type="button" role="tab" id="review-tab" aria-selected={activeTab === 'review'} aria-controls="review-panel" tabIndex={activeTab === 'review' ? 0 : -1} onClick={() => selectTab('review')}>02 <span>Review flashcards</span></button>
            </div>
            <button type="button" className="theme-toggle" aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}><Icon name={theme === 'light' ? 'moon' : 'sun'} size={19} /></button>
          </div>
          <section id="editor-panel" className="editor panel" role="tabpanel" aria-labelledby="editor-tab" hidden={activeTab !== 'editor'}>
            <div className="section-heading">
              <div><div className="section-kicker">01 / THE INPUT</div><h2 id="create-heading">Let’s make a deck</h2></div>
              <span className="heading-icon"><Icon name="spark" size={20} /></span>
            </div>
            <p className="section-description">First things first. What are we working with?</p>

            <div className="mode-selector" role="group" aria-label="Content type">
              <button type="button" className={mode === 'notes' ? 'mode active' : 'mode'} aria-pressed={mode === 'notes'} onClick={() => changeMode('notes')} disabled={fileLoading}>
                <span className="mode-icon"><Icon name="book" size={18} /></span><span><strong>Notes</strong><small>Ideas & concepts</small></span><span className="mode-radio" />
              </button>
              <button type="button" className={mode === 'qna' ? 'mode active' : 'mode'} aria-pressed={mode === 'qna'} onClick={() => changeMode('qna')} disabled={fileLoading}>
                <span className="mode-icon question-icon">?</span><span><strong>Q & A</strong><small>Questions & answers</small></span><span className="mode-radio" />
              </button>
            </div>

            <div className="input-heading">
              <label htmlFor="source">{mode === 'notes' ? 'YOUR NOTES' : 'YOUR QUESTIONS & ANSWERS'}</label>
              <div className="input-actions">
                <span className="file-control"><label className="file-upload" htmlFor="file-upload">{fileLoading ? 'Reading file…' : 'Upload .txt or .md'}</label><input id="file-upload" type="file" accept=".txt,.md" onChange={importFile} disabled={fileLoading} /></span>
                {typeof window.showOpenFilePicker === 'function' && <button className="text-button" type="button" disabled={fileLoading} onClick={openEditableFile}>Open editable file</button>}
                <button className="text-button" type="button" onClick={() => { fileRequestRef.current += 1; setFileLoading(false); setSource(EXAMPLES[mode]); setNotesFormat('text'); setFileName(''); setFileHandle(null); fileContentsRef.current = null; setMessage(''); setError(''); }}>Try an example <span>↗</span></button>
              </div>
            </div>
            {mode === 'notes' && <div className="notes-format"><label htmlFor="notes-format">Notes format</label><select id="notes-format" value={notesFormat} disabled={fileLoading} onChange={(event) => { setNotesFormat(event.target.value); setError(''); }}><option value="text">Plain text</option><option value="markdown">Markdown headings</option></select></div>}
            <textarea id="source" value={source} onChange={(event) => { fileRequestRef.current += 1; setFileLoading(false); setSource(event.target.value); setError(''); setMessage(''); }} placeholder={mode === 'notes' ? (notesFormat === 'markdown' ? '# Heading\nNotes for this card.\n\n## Next heading\nNotes for the next card.' : 'Paste your notes here...\n\n\nPut two blank lines between each idea.') : 'What would you like to remember?\nWrite the answer here.\n\nAdd your next question?'} aria-describedby={error ? 'input-hint input-error' : 'input-hint'} />
            <div className="source-actions">
              <button type="button" onClick={copySource} disabled={!source || fileLoading}>Copy source</button>
              <button type="button" onClick={downloadSource} disabled={!source || fileLoading}>Download source</button>
              {fileHandle && <button type="button" onClick={saveOriginal} disabled={!source || fileLoading}>Save original</button>}
            </div>
            <div id="input-hint" className="input-hint"><span className="hint-icon">i</span>{mode === 'notes' ? (notesFormat === 'markdown' ? 'Each Markdown heading starts a new card.' : 'Separate each idea with two blank lines.') : 'End each question with a question mark, then add its answer.'}</div>
            {error && <p id="input-error" className="error" role="alert">{error}</p>}
            <button type="button" className="generate-button" onClick={generate} disabled={fileLoading}><span><Icon name="spark" size={18} /> Create flashcards</span><Icon name="arrow" size={18} /></button>
            {cards.length > 0 && <p className="replace-note">Creating a new deck replaces the current deck. Bookmarks in the source tag will be restored.</p>}
            <div className="privacy-note"><span>✦</span> Just you and your ideas. Saved only in this browser.</div>
          </section>

          <section id="review-panel" className="review panel" role="tabpanel" aria-labelledby="review-tab" hidden={activeTab !== 'review'}>
            <div className="review-heading">
              <div className="review-title">
                <h2 id="review-heading">Time to review</h2>
                <span className="deck-count">{cards.length} {cards.length === 1 ? 'CARD' : 'CARDS'}</span>
              </div>
              {cards.length > 0 && (
                <div className="review-toolbar">
                  <div className="review-filters" role="group" aria-label="Review cards">
                    <button type="button" aria-pressed={!bookmarkedOnly} onClick={() => setReviewFilter(false)}>All cards</button>
                    <button ref={bookmarkedFilterRef} type="button" aria-pressed={bookmarkedOnly} onClick={() => setReviewFilter(true)}>Bookmarked ({bookmarks.length})</button>
                  </div>
                  {currentCard && <button type="button" className="bookmark-button" aria-pressed={bookmarks.includes(currentCard.id)} onClick={toggleBookmark}><Icon name="bookmark" size={16} /> Bookmark</button>}
                </div>
              )}
              {currentCard && (
                <div className="font-controls" role="group" aria-label="Flashcard text size">
                  <span>Text size</span>
                  <button type="button" aria-label="Decrease flashcard text size" onClick={() => setFontSize((size) => Math.max(MIN_FONT_SIZE, size - FONT_SIZE_STEP))} disabled={fontSize === MIN_FONT_SIZE}><Icon name="down" size={16} /></button>
                  <output aria-live="polite">{fontSize}px</output>
                  <button type="button" aria-label="Increase flashcard text size" onClick={() => setFontSize((size) => Math.min(MAX_FONT_SIZE, size + FONT_SIZE_STEP))} disabled={fontSize === MAX_FONT_SIZE}><Icon name="up" size={16} /></button>
                </div>
              )}
            </div>

            {currentCard ? (
              <>
                <div className="review-meta"><span>{bookmarkedOnly ? 'BOOKMARKED CARDS' : 'YOUR STUDY DECK'}</span><span>{String(reviewIndex + 1).padStart(2, '0')} / {String(reviewCards.length).padStart(2, '0')}</span></div>
                <button ref={flashcardRef} type="button" className={`flashcard ${flipped ? 'is-flipped' : ''}`} onClick={() => setFlipped(!flipped)} aria-label={`${flipped ? 'Answer' : 'Question'}: ${flipped ? currentCard.back : currentCard.front}. Click to flip card.`}>
                  <span className="card-top"><span><span className="card-dot" /> {flipped ? 'THE ANSWER' : 'THINK ABOUT IT'}</span><Icon name="spark" size={19} /></span>
                  <span className="card-content" style={{ fontSize: `${fontSize}px` }}>{flipped ? currentCard.back : currentCard.front}</span>
                  <span className="card-bottom"><span>✳</span><span><Icon name="flip" size={15} /> CLICK TO FLIP</span></span>
                </button>
                <div className="progress-track" aria-label={`Card ${reviewIndex + 1} of ${reviewCards.length}`}><span style={{ width: `${((reviewIndex + 1) / reviewCards.length) * 100}%` }} /></div>
                <div className="review-controls">
                  <button type="button" className="shuffle-button" onClick={shuffle} disabled={reviewCards.length < 2}><Icon name="shuffle" size={17} /> Shuffle</button>
                  <div className="pagination"><button type="button" aria-label="Previous card" onClick={() => navigate(reviewIndex - 1)} disabled={reviewIndex === 0}><Icon name="back" /></button><span>{reviewIndex + 1} <span>/</span> {reviewCards.length}</span><button type="button" aria-label="Next card" onClick={() => navigate(reviewIndex + 1)} disabled={reviewIndex === reviewCards.length - 1}><Icon name="arrow" /></button></div>
                </div>
              </>
            ) : bookmarkedOnly ? (
              <div className="empty-review" role="status">
                <h3>No bookmarks yet.</h3>
                <p>Switch to All cards and bookmark cards you want to revisit.</p>
              </div>
            ) : (
              <div className="empty-review">
                <div className="empty-art" aria-hidden="true"><div className="paper paper-back" /><div className="paper paper-middle" /><div className="paper paper-front"><span className="paper-star">✳</span><i /><i /><i /></div><span className="art-spark art-spark-one">✦</span><span className="art-spark art-spark-two">✳</span></div>
                <h3>A fresh start awaits.</h3>
                <p>Your flashcards will show up here.<br />Go on, give your ideas a home.</p>
                <span className="empty-tag"><span>✦</span> READY WHEN YOU ARE</span>
              </div>
            )}
          </section>
        </div>
        {storageWarning && <p className="storage-warning" role="status">{storageWarning}</p>}
        {message && <p className="source-message" role="status">{message}</p>}
      </main>
    </div>
  );
}

export default App;
