import * as pdfjsLib from './vendor/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';

// Which PDF to show: ?file=other.pdf, otherwise book.pdf next to index.html
const PDF_URL = new URLSearchParams(location.search).get('file') || 'book.pdf';

const abs = (p) => new URL(p, location.href).href;
const $ = (id) => document.getElementById(id);
const stage = $('stage');
const loader = $('loader');
const loaderText = $('loader-text');
const toolbar = $('toolbar');
const counter = $('counter');

let pdf;
let aspect = 0.707;     // page width / height, taken from page 1
let pageImages = [];    // blob URLs of rendered pages (null until rendered)
let liveImgs = [];      // <img> elements in the current book
let flip = null;
let currentIndex = 0;
let geom = null;        // { width, height, spread } of the current book

// Hardcover look: board margin around the pages, max thickness of the page block
const BOARD = 10;
const MAX_STACK = 26;   // card pages are thick
const stackThickness = () => Math.max(6, Math.min(MAX_STACK, Math.round(pdf.numPages * 0.6)));

main().catch((err) => {
  console.error(err);
  loader.querySelector('.spinner').remove();
  loaderText.textContent = `Could not load "${PDF_URL}": ${err.message}`;
});

async function main() {
  pdf = await pdfjsLib.getDocument({
    url: PDF_URL,
    wasmUrl: abs('./vendor/pdfjs/wasm/'),
    cMapUrl: abs('./vendor/pdfjs/cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: abs('./vendor/pdfjs/standard_fonts/'),
    iccUrl: abs('./vendor/pdfjs/iccs/'),
  }).promise;
  const first = await pdf.getPage(1);
  const vp = first.getViewport({ scale: 1 });
  aspect = vp.width / vp.height;
  pageImages = new Array(pdf.numPages).fill(null);

  $('download').href = PDF_URL;
  document.title = (await pdf.getMetadata().catch(() => null))?.info?.Title || 'Flipbook';

  // Render the first few pages so the book opens quickly, then the rest in the background.
  const eager = Math.min(4, pdf.numPages);
  for (let i = 0; i < eager; i++) {
    loaderText.textContent = `Rendering page ${i + 1} of ${pdf.numPages}…`;
    await renderPage(i);
  }

  buildBook();
  loader.classList.add('hidden');
  toolbar.hidden = false;

  for (let i = eager; i < pdf.numPages; i++) await renderPage(i);
}

/** Render one PDF page into a JPEG blob URL at a resolution sharp enough for fullscreen. */
async function renderPage(i) {
  const page = await pdf.getPage(i + 1);
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Largest height a page could be shown at on this screen
  const targetH = Math.min(screen.height * dpr, 2400);
  const viewport = page.getViewport({ scale: targetH / base.height });

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvas, viewport, background: '#ffffff' }).promise;

  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  pageImages[i] = URL.createObjectURL(blob);
  canvas.width = canvas.height = 0; // free memory
  page.cleanup();

  if (liveImgs[i]) liveImgs[i].src = pageImages[i];
}

/** Choose page size + single/double layout for the available space. */
function computeLayout() {
  // Leave room for the boards and page edges around the pages
  const W = stage.clientWidth - 48 - 2 * (BOARD + stackThickness());
  const H = stage.clientHeight - 48 - 2 * BOARD;
  const spreadH = Math.min(H, W / (2 * aspect));
  const singleH = Math.min(H, W / aspect);
  // Prefer an open two-page spread (it reads as a book) unless pages get too small
  const spread = spreadH >= singleH * 0.5 && spreadH * aspect >= 280;
  const h = Math.floor(spread ? spreadH : singleH);
  return { width: Math.floor(h * aspect), height: h, spread };
}

/** (Re)create the flipbook. Called on start and on resize. */
function buildBook() {
  if (flip) {
    currentIndex = flip.getCurrentPageIndex();
    flip.destroy();
  }
  // Fresh container each time (destroy() leaves the old one unusable)
  const old = $('book');
  const book = document.createElement('div');
  book.id = 'book';
  old.replaceWith(book);

  geom = computeLayout();
  const { width, height, spread } = geom;
  const wrap = $('book-wrap');
  wrap.style.width = book.style.width = `${spread ? width * 2 : width}px`;
  wrap.style.height = book.style.height = `${height}px`;
  wrap.classList.add('no-anim'); // no case animation when (re)building

  liveImgs = [];
  for (let i = 0; i < pdf.numPages; i++) {
    const page = document.createElement('div');
    page.className = 'page';
    page.dataset.density = 'hard'; // every page is stiff card: turns flat, no curl
    if (i === 0) page.classList.add('cover-front');
    if (i === pdf.numPages - 1 && pdf.numPages % 2 === 0) page.classList.add('cover-back');
    const img = document.createElement('img');
    img.draggable = false;
    img.alt = `Page ${i + 1}`;
    if (pageImages[i]) img.src = pageImages[i];
    page.appendChild(img);
    book.appendChild(page);
    liveImgs.push(img);
  }

  flip = new St.PageFlip(book, {
    width,
    height,
    size: 'fixed',
    showCover: true,
    usePortrait: !spread,
    maxShadowOpacity: 0.5,
    flippingTime: 700,
    mobileScrollSupport: false,
    drawShadow: true,
  });
  flip.loadFromHTML(book.querySelectorAll('.page'));
  if (currentIndex) flip.turnToPage(Math.min(currentIndex, pdf.numPages - 1));

  flip.on('flip', () => { updateCounter(); updateCase(); });
  flip.on('changeOrientation', () => { updateCounter(); updateCase(); });
  flip.on('changeState', (e) => {
    // Open the boards as soon as a cover starts to turn; settle once the flip ends
    if (e.data === 'flipping' || e.data === 'user_fold') updateCase(true);
    else if (e.data === 'read') updateCase();
  });
  book.classList.add('ready');
  updateCounter();
  updateCase();
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.remove('no-anim')));
}

/**
 * Position the cloth-covered boards and the page-block edges for the current state:
 * closed on the front cover, closed on the back cover, or open on a spread.
 */
function updateCase(opening = false) {
  const n = pdf.numPages;
  const { width: w, height: h, spread } = geom;
  const i = flip.getCurrentPageIndex();
  const T = stackThickness();

  // Visible page area inside the book box
  let x = 0, vw = spread ? 2 * w : w;
  let state = 'open';
  if (spread && !opening) {
    if (i === 0) { x = w; vw = w; state = 'closed-front'; }
    else if (n % 2 === 0 && i === n - 1) { vw = w; state = 'closed-back'; }
  }

  // Page edges: what you've read builds up on the left, what's left on the right
  const read = spread ? (i === 0 ? 0 : Math.min(i + 1, n)) : i;
  let left = Math.round((T * read) / n);
  let right = T - left;
  // Closed: the cover board hides the pages, only a thin board edge shows
  const closed = state !== 'open';
  if (closed) left = right = 0;
  const pad = closed ? 3 : BOARD;

  const wrap = $('book-wrap');
  wrap.dataset.state = state;
  wrap.dataset.spread = String(spread);
  const caseEl = wrap.querySelector('.case');
  Object.assign(caseEl.style, {
    left: `${x - pad - left}px`,
    top: `${-pad}px`,
    width: `${vw + 2 * pad + left + right}px`,
    height: `${h + 2 * pad}px`,
  });
  const sl = wrap.querySelector('.stack-l');
  Object.assign(sl.style, { left: `${x - left}px`, width: `${left}px` });
  const sr = wrap.querySelector('.stack-r');
  Object.assign(sr.style, { left: `${x + vw}px`, width: `${right}px` });
}

function updateCounter() {
  const i = flip.getCurrentPageIndex();
  const n = pdf.numPages;
  const landscape = flip.getOrientation() === 'landscape';
  // In a spread (after the cover) two pages are visible: i and i+1
  const label = landscape && i > 0 && i + 1 < n ? `${i + 1}–${i + 2}` : `${i + 1}`;
  counter.textContent = `${label} / ${n}`;
  $('prev').disabled = $('first').disabled = i === 0;
  const atEnd = landscape ? i + (i === 0 ? 1 : 2) >= n : i >= n - 1;
  $('next').disabled = $('last').disabled = atEnd;
}

// --- Controls ---
$('prev').onclick = () => flip.flipPrev();
$('next').onclick = () => flip.flipNext();
$('first').onclick = () => flip.flip(0);
$('last').onclick = () => flip.flip(pdf.numPages - 1);
$('fullscreen').onclick = toggleFullscreen;

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

document.addEventListener('keydown', (e) => {
  if (!flip) return;
  switch (e.key) {
    case 'ArrowRight': case 'PageDown': case ' ': flip.flipNext(); break;
    case 'ArrowLeft': case 'PageUp': flip.flipPrev(); break;
    case 'Home': flip.flip(0); break;
    case 'End': flip.flip(pdf.numPages - 1); break;
    case 'f': case 'F': toggleFullscreen(); break;
    default: return;
  }
  e.preventDefault();
});

let resizeTimer;
window.addEventListener('resize', () => {
  if (!flip) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildBook, 200);
});
