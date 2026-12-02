import { useEffect, useRef, useState } from 'react';
import { parseCards } from './parser.js';
import { readBookmarkSource, restoreHighlights, sourceOrder } from './bookmark-source.js';
import { loadDirectory, readBookmarks, rememberDirectory, saveBookmarks } from './bookmark-directory.js';
import { cardsForReview, emptyStatuses, restoreStatuses, toggleStatus } from './card-status.js';
import { manualFlip, reviewStep } from './review-navigation.js';
import { HighlightedText, MarkdownContent } from './markdown-content.js';
import { sameHighlight, selectionFromRange, updateSelectionPreview } from './highlights.js';
import { fetchGithubMarkdown } from './github-import.js';

const STORAGE_KEY = 'margin-flashcards-v1';
const MIN_FONT_SIZE = 14;
const MAX_FONT_SIZE = 30;
const FONT_SIZE_STEP = 2;
const DEFAULT_FONT_SIZE = 18;
const SUGGESTED_BOOKMARK_DIRECTORY = 'E:\\Projects\\working-directory\\flashcards-bookmarks';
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
  starred: [],
  notRequired: [],
  notesFormat: 'text',
  headingLevels: 'all',
  deckFormat: 'text',
  answersInNavigation: false,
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
    const savedIds = (ids) => Array.isArray(ids)
      ? [...new Set(ids.filter((id) => typeof id === 'string' && data.cards.some((card) => card.id === id)))]
      : [];
    const starred = savedIds(data.starred);
    const bookmarks = [...new Set([...savedIds(data.bookmarks), ...starred])];
    const deckFormat = data.deckFormat === 'markdown' || (data.deckFormat === undefined && data.mode === 'notes' && data.notesFormat === 'markdown') ? 'markdown' : 'text';
    return { state: { mode: data.mode, source: data.source, cards: data.cards, index: data.index, bookmarks, starred, notRequired: savedIds(data.notRequired), notesFormat: data.notesFormat === 'markdown' ? 'markdown' : 'text', headingLevels: ['h1-h2', 'h1-h3'].includes(data.headingLevels) ? data.headingLevels : 'all', deckFormat, fontSize: data.fontSize ?? DEFAULT_FONT_SIZE, answersInNavigation: data.answersInNavigation === true, theme: data.theme === 'dark' || data.theme === 'light' ? data.theme : defaultState.theme }, warning: '' };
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
    sequence: <><path d="M8 6h12M8 12h12M8 18h12" /><path d="M4 5v2m-1 5h2l-2 2h2m-2 3h2l-1 1 1 1H3" /></>,
    flip: <><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 7l2 5M4 12l2 5a7 7 0 0 0 12.5-2" /></>,
    book: <><path d="M4 5.5c2.8-1 5.5-.5 8 1.2 2.5-1.7 5.2-2.2 8-1.2v13c-2.8-1-5.5-.5-8 1.2-2.5-1.7-5.2-2.2-8-1.2z" /><path d="M12 6.7v13" /></>,
    bookmark: <path d="M6 4h12v17l-6-4-6 4z" />,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />,
    exclude: <><circle cx="12" cy="12" r="9" /><path d="m6 6 12 12" /></>,
    copy: <><rect x="8" y="8" width="11" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" /></>,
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
  const [headingLevels, setHeadingLevels] = useState(saved.state.headingLevels);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [fileHandle, setFileHandle] = useState(null);
  const [message, setMessage] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [directory, setDirectory] = useState(null);
  const [directoryReady, setDirectoryReady] = useState(false);
  const [directoryRevision, setDirectoryRevision] = useState(0);
  const [sourceBookmarkStatus, setSourceBookmarkStatus] = useState('');
  const [cards, setCards] = useState(saved.state.cards);
  const [deckFormat, setDeckFormat] = useState(saved.state.deckFormat);
  const [index, setIndex] = useState(saved.state.index);
  const [statuses, setStatuses] = useState({ bookmarks: saved.state.bookmarks, starred: saved.state.starred, notRequired: saved.state.notRequired });
  const [highlights, setHighlights] = useState({});
  const [cardSelection, setCardSelection] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [fontSize, setFontSize] = useState(saved.state.fontSize);
  const [answersInNavigation, setAnswersInNavigation] = useState(saved.state.answersInNavigation);
  const [theme, setTheme] = useState(saved.state.theme);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState('');
  const [storageWarning, setStorageWarning] = useState(saved.warning);
  const [activeTab, setActiveTab] = useState('editor');
  const editorTabRef = useRef(null);
  const reviewTabRef = useRef(null);
  const flashcardRef = useRef(null);
  const cardContentRef = useRef(null);
  const focusCardAfterGenerate = useRef(false);
  const filtersRef = useRef(null);
  const fileRequestRef = useRef(0);
  const fileContentsRef = useRef(null);
  const savedEntriesRef = useRef({ ...emptyStatuses(), highlights: [] });
  const bookmarkOperationRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadDirectory().then(async (handle) => {
      if (!active || !handle) return;
      setDirectory(handle);
      if (saved.state.cards.length && await handle.queryPermission({ mode: 'readwrite' }) === 'granted') {
        const orderedCards = sourceOrder(saved.state.cards);
        const entries = await readBookmarks(handle, orderedCards[0].front);
        if (active && entries !== null) {
          savedEntriesRef.current = entries;
          const restored = restoreStatuses(orderedCards, entries);
          setStatuses(restored);
          setHighlights(restoreHighlights(orderedCards, entries.highlights));
          if (Object.keys(restored).some((type) => restored[type].length < entries[type].length)) setMessage('Some saved card statuses could not be matched to the current source.');
        }
      } else if (active && saved.state.cards.length) {
        setBookmarkError('Reconnect the bookmark folder to restore saved bookmarks.');
      }
    }).catch(() => {
      if (active) setBookmarkError('Could not restore the bookmark directory. Select it again to access bookmark files.');
    }).finally(() => {
      if (active) setDirectoryReady(true);
    });
    return () => { active = false; };
  }, [saved]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, mode, source, cards, index, fontSize, theme, ...statuses, notesFormat, headingLevels, deckFormat, answersInNavigation }));
    } catch {
      setStorageWarning('Your session could not be saved in this browser. You can still review your cards.');
    }
  }, [mode, source, cards, index, fontSize, theme, statuses, notesFormat, headingLevels, deckFormat, answersInNavigation]);

  const reviewCards = cardsForReview(cards, statuses, reviewFilter);
  const currentCard = reviewCards.find((card) => card.id === cards[index]?.id);
  const reviewIndex = currentCard ? reviewCards.indexOf(currentCard) : -1;
  const visibleSide = flipped ? 'back' : 'front';
  const currentHighlights = currentCard ? highlights[currentCard.id] || [] : [];
  const selectionIsHighlighted = currentHighlights.some((highlight) => highlight.side === visibleSide &&
    sameHighlight(highlight, cardSelection, cardContentRef.current?.textContent || ''));

  useEffect(() => {
    if (!currentCard && reviewCards.length) {
      setIndex(cards.indexOf(reviewCards[0]));
      setFlipped(false);
    }
  }, [cards, currentCard, reviewCards]);

  useEffect(() => {
    let active = true;
    setSourceBookmarkStatus('');
    if (!source.trim() || !directoryReady || fileLoading) return () => { active = false; };

    const timer = setTimeout(async () => {
      const tagged = readBookmarkSource(source);
      if (tagged.error) return;
      const parsed = parseCards(mode, tagged.content, notesFormat, headingLevels);
      if (parsed.error || !parsed.cards.length) return;
      if (!directory) {
        setSourceBookmarkStatus('Choose the bookmark folder to search for saved bookmarks.');
        return;
      }
      try {
        if (await directory.queryPermission({ mode: 'readwrite' }) !== 'granted') {
          if (active) setSourceBookmarkStatus('Reconnect the bookmark folder to search for saved bookmarks.');
          return;
        }
        const entries = await readBookmarks(directory, parsed.cards[0].front);
        if (!active) return;
        if (entries === null) {
          setSourceBookmarkStatus('No bookmark file found for this source.');
        } else {
          const restored = restoreStatuses(parsed.cards, entries);
          const unmatched = Object.keys(restored).some((type) => restored[type].length < entries[type].length);
          setSourceBookmarkStatus(unmatched ? 'Some saved card statuses could not be matched.' : '');
        }
      } catch (err) {
        if (active) setSourceBookmarkStatus(`Could not search bookmark folder: ${err.message}`);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [source, mode, notesFormat, headingLevels, directory, directoryReady, directoryRevision, fileLoading]);

  useEffect(() => {
    if (flashcardRef.current) flashcardRef.current.scrollTop = 0;
    setCardSelection(null);
    updateSelectionPreview(window.CSS?.highlights, window.Highlight, null);
    return () => updateSelectionPreview(window.CSS?.highlights, window.Highlight, null);
  }, [currentCard, flipped, activeTab]);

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

  async function importGithubFile(event) {
    event.preventDefault();
    const request = ++fileRequestRef.current;
    setFileLoading(true);
    setError('');
    setMessage('');
    try {
      const { content, filename } = await fetchGithubMarkdown(githubUrl);
      if (request !== fileRequestRef.current) return;
      setSource(content);
      setFileName(filename);
      setFileHandle(null);
      fileContentsRef.current = null;
      setNotesFormat('markdown');
      setMode('notes');
      setMessage('GitHub Markdown loaded. Create flashcards when ready.');
    } catch (err) {
      if (request === fileRequestRef.current) setError(`Could not import GitHub file: ${err.message}`);
    } finally {
      if (request === fileRequestRef.current) setFileLoading(false);
    }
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
      setMessage('Source copied.');
    } catch {
      setError('Could not copy automatically. Select and copy the source text manually.');
    }
  }

  async function copyBookmarkDirectory() {
    try {
      await navigator.clipboard.writeText(SUGGESTED_BOOKMARK_DIRECTORY);
      setBookmarkError('');
      setMessage('Suggested bookmark folder copied.');
    } catch {
      setBookmarkError('Could not copy the folder path. Select and copy it manually.');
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

  async function generate() {
    if (bookmarkOperationRef.current) return;
    const tagged = readBookmarkSource(source);
    if (tagged.error) {
      setError(tagged.error);
      return;
    }
    const result = parseCards(mode, tagged.content, notesFormat, headingLevels);
    if (result.error) {
      setError(result.error);
      return;
    }
    bookmarkOperationRef.current = true;
    setBookmarkBusy(true);
    let entries = { ...emptyStatuses(), bookmarks: tagged.entries, highlights: [] };
    let notice = '';
    try {
      if (directory && await directory.queryPermission({ mode: 'readwrite' }) === 'granted') {
        const fromFile = await readBookmarks(directory, result.cards[0].front);
        if (fromFile !== null) entries = fromFile;
      } else if (directory) {
        notice = 'Reconnect the bookmark folder to restore saved bookmarks.';
      } else {
        notice = 'Choose the bookmark folder to restore saved bookmarks.';
      }
    } catch (err) {
      notice = `Could not read the bookmark file: ${err.message}. Reconnect the folder to retry.`;
    }
    const restored = restoreStatuses(result.cards, entries);
    savedEntriesRef.current = entries;
    setCards(result.cards);
    setHighlights(restoreHighlights(result.cards, entries.highlights));
    setDeckFormat(mode === 'notes' && notesFormat === 'markdown' ? 'markdown' : 'text');
    setIndex(0);
    setStatuses(restored);
    setReviewFilter('all');
    setFlipped(false);
    setError('');
    if (tagged.content !== source) setSource(tagged.content);
    setBookmarkError(notice);
    setMessage(Object.keys(restored).some((type) => restored[type].length < entries[type].length) ? 'Some saved card statuses could not be matched to the current source.' : '');
    focusCardAfterGenerate.current = true;
    selectTab('review');
    bookmarkOperationRef.current = false;
    setBookmarkBusy(false);
  }

  function navigate(direction) {
    const next = reviewStep(reviewIndex, reviewCards.length, flipped, answersInNavigation, direction);
    if (!next) return;
    setIndex(cards.indexOf(reviewCards[next.index]));
    setFlipped(next.flipped);
  }

  function flipCard() {
    setFlipped((value) => manualFlip(value, answersInNavigation));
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
        flipCard();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        navigate(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }

    window.addEventListener('keydown', handleReviewKeyDown);
    return () => window.removeEventListener('keydown', handleReviewKeyDown);
  }, [activeTab, currentCard, reviewIndex, reviewCards, cards, flipped, answersInNavigation]);

  function changeReviewFilter(filter) {
    const filtered = cardsForReview(cards, statuses, filter);
    setReviewFilter(filter);
    if (filtered.length && !filtered.some((card) => card.id === cards[index]?.id)) setIndex(cards.indexOf(filtered[0]));
    setFlipped(false);
  }

  async function connectDirectory(chooseNew = false) {
    if (typeof window.showDirectoryPicker !== 'function') throw new Error('Your browser does not support selecting a bookmark directory. Use a supported Chromium browser on localhost or HTTPS.');
    let handle = directory;
    if (!handle || chooseNew) {
      handle = await window.showDirectoryPicker({
        id: 'flashcard-bookmarks',
        mode: 'readwrite',
        ...(directory ? { startIn: directory } : {}),
      });
    } else if (await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') {
      throw new Error('Access to the bookmark directory was not granted.');
    }
    setDirectory(handle);
    try {
      await rememberDirectory(handle);
    } catch {
      setStorageWarning('The bookmark directory could not be remembered. You may need to select it again next time.');
    }
    return handle;
  }

  async function connectSourceDirectory() {
    if (bookmarkOperationRef.current) return;
    bookmarkOperationRef.current = true;
    setBookmarkBusy(true);
    setBookmarkError('');
    try {
      await connectDirectory();
      setDirectoryRevision((value) => value + 1);
    } catch (err) {
      setBookmarkError(err.name === 'AbortError' ? 'Bookmark folder selection cancelled.' : `Could not connect bookmark folder: ${err.message}`);
    } finally {
      bookmarkOperationRef.current = false;
      setBookmarkBusy(false);
    }
  }

  async function reconnectDirectory(chooseNew = false) {
    if (bookmarkOperationRef.current || !cards.length) return;
    bookmarkOperationRef.current = true;
    setBookmarkBusy(true);
    setBookmarkError('');
    try {
      const handle = await connectDirectory(chooseNew);
      setDirectoryRevision((value) => value + 1);
      const heading = cards.find((card) => card.id === 'card-0').front;
      const entries = await readBookmarks(handle, heading);
      if (entries !== null) {
        savedEntriesRef.current = entries;
        const restored = restoreStatuses(cards, entries);
        setStatuses(restored);
        setHighlights(restoreHighlights(cards, entries.highlights));
        setReviewFilter('all');
        if (Object.keys(restored).some((type) => restored[type].length < entries[type].length)) setMessage('Some saved card statuses could not be matched to the current source.');
        else setMessage('Bookmark folder connected.');
      } else {
        if (Object.values(statuses).some((ids) => ids.length) || Object.values(highlights).some((items) => items.length)) {
          savedEntriesRef.current = await saveBookmarks(handle, heading, cards, statuses, savedEntriesRef.current, highlights);
          setMessage('Existing card statuses saved in the working directory.');
        } else {
          savedEntriesRef.current = { ...emptyStatuses(), highlights: [] };
          setMessage('Bookmark folder connected.');
        }
      }
    } catch (err) {
      setBookmarkError(err.name === 'AbortError' ? 'Bookmark folder selection cancelled.' : `Could not connect bookmark folder: ${err.message}`);
    } finally {
      bookmarkOperationRef.current = false;
      setBookmarkBusy(false);
    }
  }

  async function toggleCardStatus(type) {
    if (bookmarkOperationRef.current || !currentCard) return;
    bookmarkOperationRef.current = true;
    setBookmarkBusy(true);
    setBookmarkError('');
    try {
      const handle = await connectDirectory();
      const heading = cards.find((card) => card.id === 'card-0').front;
      const existing = await readBookmarks(handle, heading);
      const currentStatuses = existing === null ? statuses : restoreStatuses(cards, existing);
      const nextStatuses = toggleStatus(currentStatuses, type, currentCard.id);
      const currentHighlights = existing === null ? highlights : restoreHighlights(cards, existing.highlights);
      savedEntriesRef.current = await saveBookmarks(handle, heading, cards, nextStatuses, existing ?? savedEntriesRef.current, currentHighlights);
      setDirectoryRevision((value) => value + 1);
      setMessage('Card status saved in the working directory.');
      setStatuses(nextStatuses);
      setHighlights(currentHighlights);
      const remainingCards = cardsForReview(cards, nextStatuses, reviewFilter);
      if (!remainingCards.some((card) => card.id === currentCard.id)) {
        if (remainingCards.length) {
          setIndex(cards.indexOf(remainingCards[Math.min(reviewIndex, remainingCards.length - 1)]));
        } else {
          filtersRef.current?.querySelector('[aria-pressed="true"]')?.focus();
        }
        setFlipped(false);
      }
    } catch (err) {
      setBookmarkError(err.name === 'AbortError' ? 'Card status not changed: folder selection was cancelled.' : `Card status not saved: ${err.message}`);
    } finally {
      bookmarkOperationRef.current = false;
      setBookmarkBusy(false);
    }
  }

  function readCardSelection() {
    const selection = window.getSelection();
    const range = selection && !selection.isCollapsed && selection.rangeCount === 1 ? selection.getRangeAt(0) : null;
    const selected = range && cardContentRef.current ? selectionFromRange(cardContentRef.current, range) : null;
    updateSelectionPreview(window.CSS?.highlights, window.Highlight, selected ? range : null);
    return selected;
  }

  async function toggleCardHighlight() {
    if (bookmarkOperationRef.current || !currentCard || !cardSelection) return;
    const cardText = cardContentRef.current?.textContent || '';
    bookmarkOperationRef.current = true;
    setBookmarkBusy(true);
    setBookmarkError('');
    try {
      const handle = await connectDirectory();
      const heading = cards.find((card) => card.id === 'card-0').front;
      const existing = await readBookmarks(handle, heading);
      const currentSelections = existing === null ? highlights : restoreHighlights(cards, existing.highlights);
      const cardSelections = currentSelections[currentCard.id] || [];
      const matchesSelection = (highlight) => highlight.side === visibleSide && sameHighlight(highlight, cardSelection, cardText);
      const alreadyHighlighted = cardSelections.some(matchesSelection);
      const nextSelections = {
        ...currentSelections,
        [currentCard.id]: alreadyHighlighted
          ? cardSelections.filter((highlight) => !matchesSelection(highlight))
          : [...cardSelections, { side: visibleSide, ...cardSelection }],
      };
      if (!nextSelections[currentCard.id].length) delete nextSelections[currentCard.id];
      const currentStatuses = existing === null ? statuses : restoreStatuses(cards, existing);
      savedEntriesRef.current = await saveBookmarks(handle, heading, cards, currentStatuses, existing ?? savedEntriesRef.current, nextSelections);
      setDirectoryRevision((value) => value + 1);
      setHighlights(nextSelections);
      setStatuses(currentStatuses);
      setMessage(alreadyHighlighted ? 'Highlight removed from the bookmark file.' : 'Highlight saved in the bookmark file.');
      setCardSelection(null);
      updateSelectionPreview(window.CSS?.highlights, window.Highlight, null);
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      setBookmarkError(err.name === 'AbortError' ? 'Highlight not changed: folder selection was cancelled.' : `Highlight not saved: ${err.message}`);
    } finally {
      bookmarkOperationRef.current = false;
      setBookmarkBusy(false);
    }
  }

  function shuffle() {
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setCards(shuffled);
    setIndex(shuffled.indexOf(cardsForReview(shuffled, statuses, reviewFilter)[0]));
    setFlipped(false);
  }

  function followSequence() {
    const orderedCards = sourceOrder(cards);
    setCards(orderedCards);
    setIndex(orderedCards.indexOf(cardsForReview(orderedCards, statuses, reviewFilter)[0]));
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
            <div className="editor-options">
              {mode === 'notes' && <div className="notes-format"><label htmlFor="notes-format">Notes format</label><select id="notes-format" value={notesFormat} disabled={fileLoading} onChange={(event) => { setNotesFormat(event.target.value); setError(''); }}><option value="text">Plain text</option><option value="markdown">Markdown headings</option></select></div>}
              {mode === 'notes' && notesFormat === 'markdown' && <div className="notes-format"><label htmlFor="heading-levels">Split at</label><select id="heading-levels" value={headingLevels} disabled={fileLoading} onChange={(event) => { setHeadingLevels(event.target.value); setError(''); }}><option value="all">All headings</option><option value="h1-h2">Level 1 and 2 headings</option><option value="h1-h3">Level 1 to 3 headings</option></select></div>}
              <p className="bookmark-directory-hint">Suggested bookmark folder: {SUGGESTED_BOOKMARK_DIRECTORY} <button type="button" className="copy-directory" aria-label="Copy suggested bookmark folder" title="Copy suggested bookmark folder" onClick={copyBookmarkDirectory}><Icon name="copy" size={16} /></button></p>
            </div>
            <form className="github-import" onSubmit={importGithubFile}>
              <label htmlFor="github-url">Public GitHub Markdown URL</label>
              <div className="github-import-controls">
                <input id="github-url" type="url" value={githubUrl} placeholder="https://github.com/owner/repo/blob/main/notes.md" onChange={(event) => setGithubUrl(event.target.value)} disabled={fileLoading} />
                <button type="submit" disabled={fileLoading || !githubUrl.trim()}>{fileLoading ? 'Loading…' : 'Load from GitHub'}</button>
              </div>
            </form>
            <textarea id="source" value={source} onChange={(event) => { fileRequestRef.current += 1; setFileLoading(false); setSource(event.target.value); setError(''); setMessage(''); }} placeholder={mode === 'notes' ? (notesFormat === 'markdown' ? '# Heading\nNotes for this card.\n\n## Next heading\nNotes for the next card.' : 'Paste your notes here...\n\n\nPut two blank lines between each idea.') : 'What would you like to remember?\nWrite the answer here.\n\nAdd your next question?'} aria-describedby={error ? 'input-hint input-error' : 'input-hint'} />
            <div className="source-actions">
              <button type="button" onClick={copySource} disabled={!source || fileLoading}>Copy source</button>
              <button type="button" onClick={downloadSource} disabled={!source || fileLoading}>Download source</button>
              {fileHandle && <button type="button" onClick={saveOriginal} disabled={!source || fileLoading}>Save original</button>}
              <button type="button" onClick={connectSourceDirectory} disabled={!directoryReady || bookmarkBusy || fileLoading}>{directory ? 'Reconnect bookmark folder' : 'Choose bookmark folder'}</button>
            </div>
            {sourceBookmarkStatus && <p className="bookmark-directory-hint" role="status">{sourceBookmarkStatus}</p>}
            <div id="input-hint" className="input-hint"><span className="hint-icon">i</span>{mode === 'notes' ? (notesFormat === 'markdown' ? (headingLevels === 'all' ? 'Each Markdown heading starts a new card.' : `Level 1 to ${headingLevels === 'h1-h2' ? 2 : 3} headings start cards; deeper headings stay in the card.`) : 'Separate each idea with two blank lines.') : 'End each question with a question mark, then add its answer.'}</div>
            {error && <p id="input-error" className="error" role="alert">{error}</p>}
            <button type="button" className="generate-button" onClick={generate} disabled={fileLoading || bookmarkBusy || !directoryReady}><span><Icon name="spark" size={18} /> Create flashcards</span><Icon name="arrow" size={18} /></button>
            {cards.length > 0 && <p className="replace-note">Creating a new deck replaces the current deck. Card statuses are loaded from your working directory.</p>}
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
                  <div ref={filtersRef} className="review-filters" role="group" aria-label="Review cards">
                    <button type="button" aria-pressed={reviewFilter === 'all'} onClick={() => changeReviewFilter('all')}>All cards</button>
                    <button type="button" aria-pressed={reviewFilter === 'bookmarks'} onClick={() => changeReviewFilter('bookmarks')}>Bookmarked ({cardsForReview(cards, statuses, 'bookmarks').length})</button>
                    <button type="button" aria-pressed={reviewFilter === 'starred'} onClick={() => changeReviewFilter('starred')}>Starred ({cardsForReview(cards, statuses, 'starred').length})</button>
                    <button type="button" aria-pressed={reviewFilter === 'notRequired'} onClick={() => changeReviewFilter('notRequired')}>Not required ({statuses.notRequired.length})</button>
                  </div>
                  <button type="button" className="bookmark-button" onClick={() => reconnectDirectory(false)} disabled={bookmarkBusy || !directoryReady}>{directory ? 'Reconnect folder' : 'Choose folder'}</button>
                  {directory && <button type="button" className="bookmark-button" onClick={() => reconnectDirectory(true)} disabled={bookmarkBusy || !directoryReady}>Change folder</button>}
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
                <div className="review-meta"><span>{{ all: 'YOUR STUDY DECK', bookmarks: 'BOOKMARKED CARDS', starred: 'STARRED CARDS', notRequired: 'NOT REQUIRED CARDS' }[reviewFilter]}</span><span>{String(reviewIndex + 1).padStart(2, '0')} / {String(reviewCards.length).padStart(2, '0')}</span></div>
                <div ref={flashcardRef} role="group" tabIndex={0} className={`flashcard ${flipped ? 'is-flipped' : ''}${answersInNavigation ? ' navigation-mode' : ''}`} onClick={() => { const selection = window.getSelection(); if (selection && !selection.isCollapsed) return; flipCard(); }} onKeyDown={(event) => { if (event.key === ' ' && event.target === event.currentTarget && !event.repeat) { event.preventDefault(); flipCard(); } }} aria-label={`${flipped ? 'Answer' : 'Question'}. ${answersInNavigation ? 'Use the arrow keys to navigate.' : 'Press Enter or Space to flip card.'}`}>
                  <span className="card-top"><span><span className="card-dot" /> {flipped ? 'THE ANSWER' : 'THINK ABOUT IT'}</span><Icon name="spark" size={19} /></span>
                  <div ref={cardContentRef} className={`card-content${deckFormat === 'markdown' ? ' markdown-content' : ''}`} style={{ fontSize: `${fontSize}px` }} onMouseUp={() => setCardSelection(readCardSelection())} onKeyUp={() => setCardSelection(readCardSelection())}>{deckFormat === 'markdown' ? <MarkdownContent text={flipped ? currentCard.back : currentCard.front} highlights={currentHighlights.filter((highlight) => highlight.side === visibleSide)} /> : <HighlightedText text={flipped ? currentCard.back : currentCard.front} highlights={currentHighlights.filter((highlight) => highlight.side === visibleSide)} />}</div>
                  <span className="card-bottom"><span>✳</span>{!answersInNavigation && <button type="button" className="card-flip" onClick={(event) => { event.stopPropagation(); flipCard(); }}><Icon name="flip" size={15} /> FLIP CARD</button>}</span>
                </div>
                <div className="progress-track" aria-label={`Card ${reviewIndex + 1} of ${reviewCards.length}`}><span style={{ width: `${((reviewIndex + 1) / reviewCards.length) * 100}%` }} /></div>
                <div className="review-controls">
                  <div className="order-controls">
                    <button type="button" className="shuffle-button" onClick={shuffle} disabled={reviewCards.length < 2}><Icon name="shuffle" size={17} /> Shuffle</button>
                    <button type="button" className="shuffle-button" onClick={followSequence} disabled={cards.length < 2} title="Restore original source order"><Icon name="sequence" size={17} /> Sequence</button>
                  </div>
                  <div className="navigation-controls">
                    <fieldset className="answer-navigation-options">
                      <legend className="visually-hidden">Answer navigation</legend>
                      <label><input type="radio" name="answer-navigation" checked={!answersInNavigation} onChange={() => setAnswersInNavigation(false)} /> Flip</label>
                      <label><input type="radio" name="answer-navigation" checked={answersInNavigation} onChange={() => setAnswersInNavigation(true)} /> Next</label>
                    </fieldset>
                    <div className="card-status-controls" role="group" aria-label="Card status">
                      <button type="button" className="bookmark-button highlight-button" aria-label={selectionIsHighlighted ? 'Remove highlight' : 'Highlight selection'} title="Select text on the card to highlight it" onMouseDown={(event) => event.preventDefault()} onClick={toggleCardHighlight} disabled={bookmarkBusy || !directoryReady || !cardSelection}>{selectionIsHighlighted ? 'Remove highlight' : 'Highlight'}</button>
                      <button type="button" className="bookmark-button status-icon-button" aria-label="Bookmark" title="Bookmark" aria-pressed={statuses.bookmarks.includes(currentCard.id)} onClick={() => toggleCardStatus('bookmarks')} disabled={bookmarkBusy || !directoryReady}><Icon name="bookmark" size={16} /></button>
                      <button type="button" className="bookmark-button status-icon-button exclude-button" aria-label="Not required" title="Not required" aria-pressed={statuses.notRequired.includes(currentCard.id)} onClick={() => toggleCardStatus('notRequired')} disabled={bookmarkBusy || !directoryReady}><Icon name="exclude" size={16} /></button>
                      <button type="button" className="bookmark-button status-icon-button" aria-label="Star" title="Star" aria-pressed={statuses.starred.includes(currentCard.id)} onClick={() => toggleCardStatus('starred')} disabled={bookmarkBusy || !directoryReady}><Icon name="star" size={16} /></button>
                    </div>
                    <div className="pagination"><button type="button" aria-label={answersInNavigation && flipped ? 'Previous: show question' : answersInNavigation ? 'Previous: show previous answer' : 'Previous card'} onClick={() => navigate(-1)} disabled={!reviewStep(reviewIndex, reviewCards.length, flipped, answersInNavigation, -1)}><Icon name="back" /></button><span>{reviewIndex + 1} <span>/</span> {reviewCards.length}</span><button type="button" aria-label={answersInNavigation && !flipped ? 'Next: show answer' : 'Next card'} onClick={() => navigate(1)} disabled={!reviewStep(reviewIndex, reviewCards.length, flipped, answersInNavigation, 1)}><Icon name="arrow" /></button></div>
                  </div>
                </div>
              </>
            ) : cards.length > 0 ? (
              <div className="empty-review" role="status">
                <h3>{reviewFilter === 'all' ? 'No required cards.' : reviewFilter === 'bookmarks' ? 'No bookmarked cards.' : reviewFilter === 'starred' ? 'No starred cards.' : 'No cards marked not required.'}</h3>
                <p>{reviewFilter === 'all' ? 'Open Not required to restore cards to your study deck.' : reviewFilter === 'notRequired' ? 'Mark a card not required to hide it from your study deck.' : 'Switch to All cards to mark cards, or check Not required for hidden cards.'}</p>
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
        {bookmarkError && <p className="storage-warning" role="alert">{bookmarkError}</p>}
        {message && <p className="source-message" role="status">{message}</p>}
      </main>
    </div>
  );
}

export default App;
