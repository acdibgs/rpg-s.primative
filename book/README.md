# The book

`npm run build:book` makes the RPG-Simple book (with its Primitive setting) from the rules markdown (`core/rules`, `modules/*/rules`, `settings/primitive/rules`) and the creature data, in three forms:

| File in book/build/ | For |
|---|---|
| `rpg-simple-v0.4-paperback-6x9.pdf` | Printing as a paperback (for example Amazon KDP): 6 x 9 in, mirrored margins with the gutter inside, chapters start on a right-hand page, fonts embedded. |
| `rpg-simple-v0.4-ereader.pdf` | E-ink readers and tablets that show PDFs: a small page (4.5 x 6 in), clickable contents and index. |
| `rpg-simple-v0.4.epub` | Kindle (KDP and Send to Kindle take EPUB), Kobo, Apple Books and other readers: the text reflows to the screen. |
| `rpg-simple-v0.4-cover.png` | The ebook cover, 1600 x 2560 (KDP asks for it separately). |

Every form has a title page, contents and an index. The PDFs have running headers (the chapter on left pages, the section on right pages) and footers (page number, the book's name or the site). An EPUB has no fixed pages, so it has no headers, footers or page numbers: the reader shows its own, and the index links to the places instead of naming page numbers.

`npm run build:book -- --only paperback` (or `ereader`, `epub`) makes one of them. It needs Edge or Chrome, like the videos, and takes under a minute.

## Settings: book.yaml

- Title, subtitle, author, copyright line and ISBNs (empty ones are left out).
- Page sizes and margins for the two PDFs (inches) and the body font size (points).
- The chapters: which rules file, its title in the book, the cave painting that opens it, and top-level sections to leave out.
- Extra index terms. The index also lists every name in the game data: skills, traits, behaviors, weapons, armor, kits, other equipment, resources and creatures.

A new rules file is not in the book until it is added to `chapters`; the build says so.

## How it works

`scripts/build-book.js` turns the markdown into HTML with the rules page's converter (`scripts/build-rules.js`), replaces the generated bestiary cards with cards from the data and their art, and marks the index places: the first mention of each term under each heading. A heading named for a term is its main place (bold in the index). A term with more than 15 places keeps its main ones and the most mentioned.

For the PDFs, [Paged.js](https://pagedjs.org) (a dev dependency, pinned to 0.4.3) lays the book out in pages in Edge, which prints the PDF. The page numbers in the contents and the index come from a first layout; a second layout checks that nothing moved. The EPUB is written directly: XHTML chapters, navigation for new and old readers, the art drawn to PNG, every file checked as XML and every link checked against its target.

## Before publishing

- Fill in the author, copyright and ISBN in book.yaml.
- Check the EPUB with EPUBCheck (needs Java), or upload it to KDP and look at it in Kindle Previewer.
- A paperback also needs a cover with spine and back. Its size depends on the page count and the paper.
- The art is in colour. KDP's black-and-white interior is cheaper, and the art then prints in greys.
