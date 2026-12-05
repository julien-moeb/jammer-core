// Planche de contrôle des schémas animés (positions de départ et d'arrivée).
// Usage : npx vite-node scripts/preview-animations.ts <dossier>
import sharp from 'sharp';
import { ANIMATIONS } from '../src/animation/library';
import { arrowsFor, shapesFor, type Shape } from '../src/animation/figure';

const COLORS: Record<string, string> = {
  body: '#F4F1FA', far: 'rgba(244,241,250,0.42)', glow: 'rgba(255,45,85,0.35)', accent: '#FF2D55',
  arrow: '#3CF2C4', prop: '#6B6488', band: '#2FA8FF', ground: '#3A3550', ball: '#2FA8FF',
};
function toSvg(s: Shape): string {
  const c = COLORS[s.role];
  switch (s.kind) {
    case 'line': return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${c}" stroke-width="${s.w}" stroke-linecap="round"/>`;
    case 'path': return `<path d="${s.d}" fill="none" stroke="${c}" stroke-width="${s.w}" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} ${s.marker ? 'marker-end="url(#a)"' : ''}/>`;
    case 'circle': return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${s.fill ? c : 'none'}"/>`;
    case 'rect': return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx}" fill="${c}"/>`;
    case 'ellipse': return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
  }
}
const out = process.argv[2] ?? '/tmp/anim';
const names = Object.keys(ANIMATIONS);
const cols = 4;
const W = 200, H = 130;
let body = '';
names.forEach((n, i) => {
  const def = ANIMATIONS[n];
  const x = (i % cols) * W * 2;
  const y = Math.floor(i / cols) * H;
  [def.from, def.to].forEach((pose, k) => {
    const shapes = [...shapesFor(def, pose), ...(k === 1 ? arrowsFor(def) : [])];
    body += `<g transform="translate(${x + k * W},${y})"><rect width="${W - 2}" height="${H - 2}" fill="#14102A"/>${shapes.map(toSvg).join('')}<text x="6" y="12" fill="#aaa" font-size="10" font-family="sans-serif">${n} ${k ? 'B' : 'A'}</text></g>`;
  });
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * W * 2}" height="${Math.ceil(names.length / cols) * H}"><defs><marker id="a" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#3CF2C4"/></marker></defs><rect width="100%" height="100%" fill="#000"/>${body}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(`${out}.png`);
console.log(`${out}.png`, names.length);
