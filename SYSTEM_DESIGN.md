# Flashcards system design

## Goal

Turn pasted notes or question-and-answer text into a deck that can be reviewed
one card at a time. The app runs entirely in the browser; it has no account,
server, or external data dependency.

## User flow

1. Select Notes or Q&A and paste source text.
   Alternatively, load a `.txt` or `.md` file into the editor; Markdown
   selects Notes and heading-based parsing. Files are read locally.
2. Generate a deck, correcting the input if no valid cards can be made.
   Successful generation opens the flashcards tab.
3. Flip cards to reveal their content, move between cards, shuffle the deck,
   restore source order with Sequence, bookmark or star cards for focused review, hide cards that are not required,
   or adjust flashcard text size with the
   up and down buttons.
   Optionally, navigation steps through each question and answer in order;
   previous retraces the same steps.
4. Switch between the input and flashcards tabs to edit or review the deck.

The current source, selected mode, generated cards, card statuses, review position,
text size, and light or dark theme are saved in browser local storage.
The answer-navigation preference is saved as well.
The notes format is saved with the source.
Generating a new deck replaces the current deck and restores card statuses from the
working directory when permission is available. Data remains local.

## Input and card model

- **Notes:** Each non-empty block separated by two or more blank lines becomes
  one card. A single blank line remains within the block. The first line is
  the front; the remaining lines are the back. A single-line block appears on
  both sides.
- **Markdown notes:** By default every ATX or setext heading starts a new card.
  Optional level 1–2 and level 1–3 settings keep deeper headings inside the card.
  Its heading is the front, and the lines up to the next selected heading are the
  back. Headings in fenced code blocks are content. Nonblank text before the
  first heading is rejected, and Markdown syntax in card content is preserved
  for bookmark matching while rendered as formatted content during review.
- **Q&A:** A question starts on a line containing a question mark. Text through
  the first question mark is the front; text after it and subsequent lines up
  to the next question are the answer. Blank lines are optional. A leading
  `Q:` or `A:` is removed. An incomplete question is reported rather than
  silently discarded, and text before the first question is invalid.

Cards have a stable ID for the lifetime of a generated deck, a front, and a
back. Empty input and invalid Q&A do not replace the existing deck.

## Architecture

- **React UI:** A responsive editor and review interface, with accessible
  buttons, labeled input, status messages, and keyboard-operable controls.
  Markdown is rendered without raw HTML or remote images; links open separately.
- **Parsing module:** Pure functions convert normalized input into cards and
  return actionable errors. This keeps parsing independent from React.
- **App state:** React owns the editor, deck, review position, and revealed
  state. Statuses use card IDs and the review filter selects a subset without
  removing cards. Starred cards are always bookmarked, while not-required cards
  are hidden outside their own filter. Shuffle preserves card content and status;
  Sequence restores the source order and starts at the first card in the active filter.
- **Theme:** The initial theme follows the device preference unless a previous
  selection is saved. The theme toggle is available on both screens.
- **Persistence:** A versioned local-storage record is read at startup and
  written when persisted state changes. Unavailable or malformed storage must
  not prevent the app from working; the UI informs the user when saving fails.
- **Bookmarks:** A user-selected directory contains a versioned `.txt` JSON
  file keyed by the exact first heading; its safe filename includes a SHA-256
  digest. Bookmarks, stars, and not-required marks each store card text and a
  duplicate occurrence number. Files containing only bookmarks remain valid.
  Directory handles are remembered in IndexedDB and permissions may need to be
  re-granted. The editor searches the authorized directory when source changes;
  the suggested Windows path must be selected by the user because browsers
  cannot access or preselect arbitrary paths. Unmatched statuses are preserved
  when saving. Different sources
  with the same first heading share a file. Legacy source tags are read and
  removed from the editor when generating, but never written back.

## Validation

Use focused tests for notes and Q&A parsing, including line endings, blank
lines, inline answers, and invalid input. Build the production bundle to
validate the React application and its dependencies.
