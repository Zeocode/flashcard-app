# Margin

A small, browser-based flashcard app for revising notes and questions. Paste
your material, make a deck, and flip through it at your own pace. Your work is
saved in this browser; nothing is sent to a server.

Use the **Paste your content** and **Review flashcards** tabs to switch
between editing and reviewing. Creating a deck opens the review tab.
Use the up and down arrows above a flashcard to adjust its text size; the
setting is saved in your browser.
Use the theme button next to the tabs to switch between light and dark mode.
The initial theme follows your device preference; your selection is saved.
Use **Bookmark** while reviewing a card, then select **Bookmarked** to review
only saved cards. Bookmarks persist with the current deck across reloads and
shuffles. Creating a new deck replaces the current deck and its bookmarks.

## Get started

Requires Node.js 18 or newer.

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the parser tests and
`npm run build` to create a production build.

## Input formats

For **Notes**, separate ideas with two blank lines. A single blank line stays
within the same card. The first line is the front and the rest is the back.
A single-line idea appears on both sides.

For **Q&A**, write each question on a line ending in `?`, followed by its
answer. Answers can be on the same line or span multiple lines. A new line
containing `?` starts the next question; optional `Q:` and `A:` prefixes are
removed. Each question needs an answer.

See [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for the application design.
