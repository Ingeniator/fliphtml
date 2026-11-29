// Generates public/book.pdf — an 8-page A4 placeholder so the viewer works out of the box.
const fs = require('fs');
const path = require('path');
const N = 8, W = 595, H = 842;
const colors = ['0.85 0.33 0.31', '0.30 0.55 0.85', '0.35 0.70 0.45', '0.95 0.65 0.25'];
const objs = [];
const add = (s) => (objs.push(s), objs.length);
const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
const pagesId = objs.length + 1 + N * 2; // reserved below
const kids = [];
for (let i = 0; i < N; i++) {
  const c = colors[i % colors.length];
  const label = i === 0 ? 'Cover' : i === N - 1 ? 'Back' : `Page ${i + 1}`;
  const stream = `${c} rg 40 40 ${W - 80} ${H - 80} re f 1 1 1 rg BT /F1 64 Tf ${W / 2 - label.length * 18} ${H / 2} Td (${label}) Tj ET`;
  const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${content} 0 R /Resources << /Font << /F1 ${font} 0 R >> >> >>`));
}
add(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${N} >>`);
const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
let out = '%PDF-1.4\n';
const offsets = objs.map((o, i) => { const off = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return off; });
const xref = out.length;
out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync(path.join(__dirname, '..', 'public', 'book.pdf'), out, 'latin1');
console.log('wrote public/book.pdf');
