// Génère les icônes PNG à partir du fichier SVG fourni (utilisé tel quel).
// Usage : npm run icons
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/icons/jammer-core-icon.svg', import.meta.url));
const sizes = [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['favicon-32.png', 32],
];
for (const [name, size] of sizes) {
  await sharp(svg, { density: 300 })
    .resize(size, size)
    .png()
    .toFile(new URL(`../public/icons/${name}`, import.meta.url).pathname);
  console.log(`✓ ${name} (${size} px)`);
}
