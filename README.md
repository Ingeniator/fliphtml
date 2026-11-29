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

### GitHub Pages (live: https://ingeniator.github.io/fliphtml/)

Every push to `main` publishes `public/` through `.github/workflows/pages.yml`.
The workflow runs `npm ci`, which fills `public/vendor`, so vendor files are not committed.

To replace the PDF:

```bash
cp ~/new.pdf public/book.pdf
git commit -am "Update PDF" && git push    # live in ~1 minute
```

### Your own server with Caddy (alternative)

1. One-time setup on the VM: `sudo mkdir -p /var/www/fliphtml && sudo chown $USER /var/www/fliphtml`
2. Add the site block from `deploy/Caddyfile` to `/etc/caddy/Caddyfile` with your domain, then run `sudo systemctl reload caddy`.
3. `./deploy.sh user@host` uploads `public/`. Run it again after each change.

`scripts/sample-pdf.js` regenerates a placeholder `book.pdf` for testing.
