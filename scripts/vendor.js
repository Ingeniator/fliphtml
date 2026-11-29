// Copies the browser builds of the libraries into public/vendor
const fs = require('fs');
const path = require('path');
const files = {
  'pdfjs-dist/build/pdf.min.mjs': 'pdf.min.mjs',
  'pdfjs-dist/build/pdf.worker.min.mjs': 'pdf.worker.min.mjs',
  'page-flip/dist/js/page-flip.browser.js': 'page-flip.browser.js',
};
const out = path.join(__dirname, '..', 'public', 'vendor');
fs.mkdirSync(out, { recursive: true });
for (const [src, dst] of Object.entries(files)) {
  fs.copyFileSync(require.resolve(src), path.join(out, dst));
  console.log('vendor:', dst);
}
// Decoder/font assets PDF.js loads on demand (JPEG2000/JBIG2 images, CJK text, colour profiles)
const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
for (const dir of ['wasm', 'cmaps', 'standard_fonts', 'iccs']) {
  fs.cpSync(path.join(pdfjsRoot, dir), path.join(out, 'pdfjs', dir), { recursive: true });
  console.log('vendor:', `pdfjs/${dir}/`);
}
