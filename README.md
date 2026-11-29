# fliphtml

A minimal self-hosted FlipHTML5-style viewer: serves one PDF with a page-turn effect.

- **PDF.js** renders each page to an image
- **StPageFlip** does the page-curl animation (drag a corner, click, or use the arrow keys)
- Two-page spreads on wide screens, one page at a time on phones
- Static files only: no backend needed

## Use

```bash
npm install          # also copies the libraries into public/vendor
cp ~/my.pdf public/book.pdf
npm start            # http://localhost:8080
```

To show a different file: `http://localhost:8080/?file=other.pdf`

Keys: ← → / PageUp PageDown / Space, Home, End, F for fullscreen.

## Deploy

Upload the `public/` folder to any static host (Netlify, Vercel, GitHub Pages, S3, nginx).
`public/vendor` must be included. Run `npm run vendor` if it's missing.

`scripts/sample-pdf.js` regenerates the placeholder `book.pdf`.
