# Margin

A small, browser-based flashcard app for revising notes and questions. Paste
your material, make a deck, and flip through it at your own pace. Your work is
saved in this browser; nothing is sent to a server.

Use the **Paste your content** and **Review flashcards** tabs to switch
between editing and reviewing. Creating a deck opens the review tab.
In the review screen, use the left and right arrow keys to navigate and Enter
to flip the card. Tab controls retain their usual keyboard behavior.
Use the up and down arrows above a flashcard to adjust its text size; the
setting is saved in your browser.
Use the theme button next to the tabs to switch between light and dark mode.
The initial theme follows your device preference; your selection is saved.
Use **Bookmark** while reviewing a card, then select **Bookmarked** to review
only saved cards. Bookmarks persist with the current deck across reloads and
shuffles. Bookmarking also updates a tag at the top of the editor source. Use
**Copy source** for pasted text or **Download source** to save a tagged file;
paste or upload it later to restore bookmarks when creating the deck.

On supported browsers, **Open editable file** allows **Save original** after
the browser grants permission. Reopen the file after a reload to save to it
again. The app refuses to overwrite a file changed externally since opening.
If the editor source changes after deck creation, regenerate the deck before
bookmarking so its tag matches the new source.

## Get started

Requires Node.js 18 or newer.

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the parser tests and
`npm run build` to create a production build.

## Input formats

Upload a `.txt` or `.md` file using the editor. Its contents are loaded into
the editor without replacing the existing deck until you create flashcards.
Text files use the selected Notes or Q&A format. Markdown files select Notes
and Markdown headings automatically. You can also select the Notes format
manually for pasted content.

For **Notes**, separate ideas with two blank lines. A single blank line stays
within the same card. The first line is the front and the rest is the back.
A single-line idea appears on both sides.

For **Markdown notes**, every heading (including subheadings and underlined
headings) starts a card, with the heading on the front and text up to the
next heading on the back. Start the file with a heading. Headings inside
fenced code blocks do not start cards; card text retains Markdown syntax.

For **Q&A**, write each question on a line ending in `?`, followed by its
answer. Answers can be on the same line or span multiple lines. A new line
containing `?` starts the next question; optional `Q:` and `A:` prefixes are
removed. Each question needs an answer.

See [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for the application design.
