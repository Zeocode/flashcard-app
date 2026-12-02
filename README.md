# Margin

A small, browser-based flashcard app for revising notes and questions. Paste
your material, make a deck, and flip through it at your own pace. Your work is
saved in this browser; nothing is sent to a server.

Use the **Paste your content** and **Review flashcards** tabs to switch
between editing and reviewing. Creating a deck opens the review tab.
In the review screen, use the left and right arrow keys to navigate. Tab
controls retain their usual keyboard behavior.
Select **Next** beside the navigation buttons to step through each question
and answer in order; Previous retraces those steps. Select **Flip** to navigate
directly between cards and flip a card by clicking it, pressing Enter or Space,
or using the Flip card button. Manual flipping is disabled in **Next** mode.
The setting is saved in this browser.
Use **Sequence** beside Shuffle to restore the original source order and start
at the first card in the current filter.
Use the up and down arrows above a flashcard to adjust its text size; the
setting is saved in your browser.
Use the theme button next to the tabs to switch between light and dark mode.
The initial theme follows your device preference; your selection is saved.
Use the **Bookmark** icon beside the navigation options while reviewing a card,
then select **Bookmarked** to review
only saved cards. **Star** also bookmarks a card; removing its bookmark removes
the star. Select **Starred** to review just starred cards. Use the **Not
required** icon to hide a card from the normal, bookmarked, and starred views. Open the
**Not required** filter and toggle the button again to restore it.
The first time you mark a card, select a working directory.
The app saves all three statuses in a separate `.txt` file named from the first card's
heading and automatically loads it for future decks with the same first heading.
The source text and source file are not modified. Different sources with the
same first heading share a bookmark file; use distinct first headings to keep
them separate.

Select text on either side of a card to preview it in green, then choose
**Highlight** to save that specific occurrence in the same bookmark file.
The preview is temporary and is not saved until you choose **Highlight**.
Select a saved highlight again and choose
**Remove highlight** to remove it. Highlights created by older versions did
not record a position, so they appear on the first matching occurrence; remove
and reselect them if a different occurrence was intended.

The browser may ask you to reconnect the directory after a restart. Use
**Reconnect folder** to restore access or **Change folder** to choose another.
When source text is pasted or loaded, the app automatically searches the
authorized directory for its bookmarks. The suggested directory is
`E:\Projects\working-directory\flashcards-bookmarks`; choose it using
**Choose bookmark folder**. Browsers cannot preselect a filesystem path or
grant access without your interaction. After the folder is selected, the
picker can start at the previously selected folder.
Working-directory access requires a browser supporting the File System Access
API (such as Chromium) on localhost or HTTPS. If access is denied or saving
fails, the card's status is not changed. Old bookmark tags are read when generating
a deck and removed from the editor, so their bookmarks can be saved to a file.

On supported browsers, **Open editable file** allows **Save original** after
the browser grants permission. Reopen the file after a reload to save to it
again. The app refuses to overwrite a file changed externally since opening.

## Get started

Requires Node.js 18 or newer.

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the parser tests and
`npm run build` to create a production build.

## Deploy to GitHub Pages

Push this project to a GitHub repository, then set **Settings → Pages →
Build and deployment → Source** to **GitHub Actions**. The included workflow
tests, builds, and deploys the site on pushes to `master`; it can also be run
manually from the **Actions** tab. If your deployment branch is not `master`,
update the workflow's branch filter.

After deployment, the **Actions** run links to the site, normally at
`https://<username>.github.io/<repository>/`. The relative Vite base also
supports a user or organization site at `https://<username>.github.io/`.
GitHub Pages publishes the app publicly; it does not upload your notes or
bookmark files. Opening the HTTPS site on a phone does not guarantee access
to a synced bookmark folder: the phone browser must support the File System
Access API and provide access to that folder.

## Input formats

Upload a `.txt` or `.md` file using the editor. Its contents are loaded into
the editor without replacing the existing deck until you create flashcards.
Text files use the selected Notes or Q&A format. Markdown files select Notes
and Markdown headings automatically. You can also select the Notes format
manually for pasted content.

To import a Markdown file from a public GitHub repository, paste its GitHub
file URL (`https://github.com/owner/repo/blob/branch/path/file.md`) or raw
URL into **Public GitHub Markdown URL** and select **Load from GitHub**.
The file is fetched directly from GitHub into the editor; the current deck
is unchanged until you create flashcards. Importing does not change the
GitHub file. Private repositories and Git LFS files are not supported.

For **Notes**, separate ideas with two blank lines. A single blank line stays
within the same card. The first line is the front and the rest is the back.
A single-line idea appears on both sides.

For **Markdown notes**, every heading (including subheadings and underlined
headings) starts a card, with the heading on the front and text up to the
next heading on the back. Alternatively, select **Level 1 and 2 headings**
under **Split at** to start cards only at `#` and `##` headings (including
underlined level 1 and 2 headings), or **Level 1 to 3 headings** to include
`###` as well; deeper headings remain in the card.
Start the file with a heading selected for splitting. Changing the split
option can change card contents, so previously saved statuses for changed
cards may not match until the original split option is selected again. Headings inside
fenced code blocks do not start cards. Flashcards render Markdown formatting,
including lists, links, tables, and code, without showing markup. Links open in
a new tab; images are shown as their alt text. Source text and bookmark
matching retain the original Markdown.

For **Q&A**, write each question on a line ending in `?`, followed by its
answer. Answers can be on the same line or span multiple lines. A new line
containing `?` starts the next question; optional `Q:` and `A:` prefixes are
removed. Each question needs an answer.

See [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) for the application design.
